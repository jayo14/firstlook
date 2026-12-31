import logging
import smtplib
import uuid
from datetime import UTC, datetime, timedelta

import httpx
from botocore.exceptions import BotoCoreError, ClientError
from celery.exceptions import MaxRetriesExceededError, SoftTimeLimitExceeded
from sqlalchemy import delete, text, update
from sqlalchemy.exc import OperationalError

from app.core.config import get_settings
from app.core.db import worker_session
from app.models import LoginToken, Photo, PhotoStatus, UserSession
from app.services.auth import issue_login_token
from app.services.email import send_email
from app.services.images import BadImageError, all_keys, original_key, render_variants, variant_key
from app.services.storage import get_storage
from app.worker.celery_app import celery_app

logger = logging.getLogger(__name__)

_STUCK_AFTER = timedelta(minutes=15)


@celery_app.task(
    name="firstlook.send_login_link",
    autoretry_for=(httpx.HTTPError, smtplib.SMTPException, OSError, OperationalError),
    retry_backoff=2,
    retry_backoff_max=30,
    max_retries=4,
)
def send_login_link(email: str) -> None:
    """Make the login token here, so it is never stored in the queue."""
    settings = get_settings()
    with worker_session() as db:
        token = issue_login_token(db, email)
    # A fragment is not sent to servers, so the token stays out of access logs.
    link = f"{settings.web_origin}/auth/verify#{token}"
    send_email(
        email,
        "Your FirstLook sign-in link",
        f"Open this link to sign in to FirstLook:\n\n{link}\n\n"
        f"It works once and lasts {settings.login_token_minutes} minutes. "
        "If you did not ask for it, ignore this email.",
    )


@celery_app.task(bind=True, name="firstlook.process_photo", max_retries=4)
def process_photo(self, photo_id: str, user_id: str) -> None:  # type: ignore[no-untyped-def]
    photo_uuid, owner = uuid.UUID(photo_id), uuid.UUID(user_id)
    try:
        _render_photo(photo_uuid, owner)
    except (BadImageError, SoftTimeLimitExceeded):
        logger.info("Photo %s could not be read", photo_uuid)
        _finish_photo(photo_uuid, owner, status=PhotoStatus.FAILED.value)
        get_storage().delete(original_key(photo_uuid))
    except (OSError, BotoCoreError, ClientError, OperationalError) as exc:
        try:
            raise self.retry(exc=exc, countdown=2 ** (self.request.retries + 1))
        except (MaxRetriesExceededError, type(exc)):
            _finish_photo(photo_uuid, owner, status=PhotoStatus.FAILED.value)
            raise


def _render_photo(photo_id: uuid.UUID, user_id: uuid.UUID) -> None:
    storage = get_storage()
    original = storage.get(original_key(photo_id))
    if original is None:
        # Already processed or deleted. A repeated job must not undo that.
        return
    rendered = render_variants(original)
    for width, data in rendered.variants.items():
        storage.put(variant_key(photo_id, width), data, "image/webp")
    kept = _finish_photo(
        photo_id, user_id, status=PhotoStatus.READY.value, width=rendered.width, height=rendered.height
    )
    # The photo may have been removed while it was being prepared.
    storage.delete(*([original_key(photo_id)] if kept else all_keys(photo_id)))


def _finish_photo(photo_id: uuid.UUID, user_id: uuid.UUID, **values: object) -> bool:
    with worker_session(user_id) as db:
        result = db.execute(
            update(Photo)
            .where(Photo.id == photo_id, Photo.user_id == user_id, Photo.status == PhotoStatus.PROCESSING)
            .values(**values)
        )
        db.commit()
        return bool(result.rowcount)  # type: ignore[attr-defined]


@celery_app.task(
    name="firstlook.delete_photo_files",
    autoretry_for=(OSError, BotoCoreError, ClientError),
    retry_backoff=5,
    max_retries=6,
)
def delete_photo_files(photo_ids: list[str]) -> None:
    storage = get_storage()
    for photo_id in photo_ids:
        storage.delete(*all_keys(uuid.UUID(photo_id)))


@celery_app.task(name="firstlook.purge_expired")
def purge_expired() -> None:
    now = datetime.now(UTC)
    with worker_session() as db:
        db.execute(delete(LoginToken).where(LoginToken.expires_at < now))
        db.execute(delete(UserSession).where(UserSession.expires_at < now))
        # Row-level security hides other people's photos. This setting opens
        # them to this job, which may only mark them as failed.
        db.execute(text("select set_config('app.job', 'cleanup', true)"))
        stuck = db.scalars(
            update(Photo)
            .where(Photo.status == PhotoStatus.PROCESSING, Photo.created_at < now - _STUCK_AFTER)
            .values(status=PhotoStatus.FAILED.value)
            .returning(Photo.id)
        ).all()
        db.commit()
    get_storage().delete(*(original_key(photo_id) for photo_id in stuck))
