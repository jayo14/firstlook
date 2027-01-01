import asyncio
import contextlib
import logging
import smtplib
import uuid
from concurrent.futures import ThreadPoolExecutor, as_completed
from dataclasses import asdict
from datetime import UTC, datetime, timedelta
from typing import Any

import duckdb
import httpx
from botocore.exceptions import BotoCoreError, ClientError
from celery.exceptions import MaxRetriesExceededError, SoftTimeLimitExceeded
from redis import Redis
from redis.exceptions import LockError
from sqlalchemy import case, delete, select, text, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.db import worker_session
from app.models import (
    AiProvider,
    Area,
    LoadStatus,
    LoginToken,
    Photo,
    PhotoStatus,
    Place,
    SiteState,
    TopPlaces,
    UserSession,
)
from app.services.ai.client import AiFailure, list_models
from app.services.ai.providers import STALE_AFTER, open_key
from app.services.ai.registry import PROVIDERS
from app.services.auth import issue_login_token
from app.services.email import send_email
from app.services.finder.overture import FoundPlace, read_places
from app.services.finder.ratings import KEEP_FOR
from app.services.finder.search import SearchUnavailableError, examine, new_client
from app.services.finder.sites import network_works
from app.services.finder.trades import ALL_TRADES
from app.services.images import BadImageError, all_keys, original_key, render_variants, variant_key
from app.services.storage import get_storage
from app.worker.celery_app import celery_app

logger = logging.getLogger(__name__)

_STUCK_AFTER = timedelta(minutes=15)
_RECHECK_AFTER = timedelta(days=30)
_MAX_SITES = 150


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


@celery_app.task(bind=True, name="firstlook.load_area", max_retries=20, soft_time_limit=280, time_limit=300)
def load_area(self, area_id: str) -> None:  # type: ignore[no-untyped-def]
    """Copy the businesses of one area from the open places dataset."""
    area_uuid = uuid.UUID(area_id)
    # Reading the dataset takes a few hundred megabytes, so only one area loads at a time.
    lock = Redis.from_url(get_settings().redis_url).lock("finder:loading", timeout=310, blocking=False)
    if not lock.acquire():
        raise self.retry(countdown=5)
    try:
        with worker_session() as db:
            area = db.get(Area, area_uuid)
            if area is None or area.status != LoadStatus.LOADING:
                return
        places = read_places(area)
        with worker_session() as db:
            _save_places(db, places)
            _finish_area(db, area_uuid, LoadStatus.READY)
        logger.info("Loaded %d places for area %s", len(places), area_uuid)
    except (duckdb.Error, httpx.HTTPError, KeyError, ValueError, SoftTimeLimitExceeded):
        logger.exception("Could not load area %s", area_uuid)
        with worker_session() as db:
            _finish_area(db, area_uuid, LoadStatus.FAILED)
    finally:
        with contextlib.suppress(LockError):
            lock.release()


def _finish_area(db: Session, area_id: uuid.UUID, status: LoadStatus) -> None:
    loaded_at = {"loaded_at": datetime.now(UTC)} if status is LoadStatus.READY else {}
    db.execute(update(Area).where(Area.id == area_id).values(status=status.value, **loaded_at))
    db.commit()


def _save_places(db: Session, places: list[FoundPlace]) -> None:
    now = datetime.now(UTC)
    for start in range(0, len(places), 500):
        batch = [asdict(place) | {"loaded_at": now} for place in places[start : start + 500]]
        query = insert(Place).values(batch)
        new: dict[str, Any] = {name: query.excluded[name] for name in batch[0] if name != "id"}
        # A website that was checked and did not change keeps its result.
        same_site = Place.website.is_not_distinct_from(query.excluded.website) & Place.site_checked_at.is_not(None)
        new["site_state"] = case((same_site, Place.site_state), else_=query.excluded.site_state)
        new["site_checked_at"] = case((same_site, Place.site_checked_at), else_=None)
        new["searched_at"] = case((same_site, Place.searched_at), else_=None)
        db.execute(query.on_conflict_do_update(index_elements=[Place.id], set_=new))
    db.commit()


@celery_app.task(name="firstlook.check_sites", soft_time_limit=280, time_limit=300)
def check_sites(area_id: str, trade: str) -> None:
    """Find out which businesses of one or every kind in an area have a working website."""
    old = datetime.now(UTC) - _RECHECK_AFTER
    with worker_session() as db:
        area = db.get(Area, uuid.UUID(area_id))
        if area is None:
            return
        places = db.scalars(
            select(Place)
            .where(
                Place.lon.between(area.west, area.east),
                Place.lat.between(area.south, area.north),
                *([] if trade == ALL_TRADES else [Place.trades.contains([trade])]),
                # A place without a check date has not been searched for, even if its listing shows no website.
                Place.site_checked_at.is_(None) | (Place.site_checked_at < old),
            )
            .order_by((Place.site_state == SiteState.UNCHECKED).desc(), Place.is_mobile.desc(), Place.confidence.desc())
            .limit(_MAX_SITES)
        ).all()
        db.expunge_all()
    if not places or not network_works():
        return
    finished = 0
    with new_client() as client, ThreadPoolExecutor(max_workers=16) as pool, worker_session() as db:
        checks = {pool.submit(examine, client, place): place.id for place in places}
        try:
            for done in as_completed(checks):
                try:
                    state, website = done.result()
                except SearchUnavailableError:
                    continue
                values = {"site_state": state.value, "website": website, "site_checked_at": datetime.now(UTC)}
                db.execute(update(Place).where(Place.id == checks[done]).values(**values))
                # Saved one by one, so people watching the search see results arrive.
                db.commit()
                finished += 1
        except SoftTimeLimitExceeded:
            pool.shutdown(wait=False, cancel_futures=True)
    if finished and (len(places) == _MAX_SITES or finished < len(places)):
        check_sites.delay(area_id, trade)


@celery_app.task(name="firstlook.purge_expired")
def purge_expired() -> None:
    now = datetime.now(UTC)
    with worker_session() as db:
        db.execute(delete(LoginToken).where(LoginToken.expires_at < now))
        db.execute(delete(UserSession).where(UserSession.expires_at < now))
        # Google's numbers are only borrowed, so they are forgotten after a month.
        old = now - KEEP_FOR
        db.execute(delete(TopPlaces).where(TopPlaces.checked_at < old))
        db.execute(update(Place).where(Place.rated_at < old).values(rating=None, reviews=None, rated_at=None))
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


@celery_app.task(name="firstlook.refresh_ai_models")
def refresh_ai_models(user_id: str, provider_id: str) -> None:
    """Read a provider's list of models again. The job carries ids only, never a key."""
    mine = select(AiProvider).where(AiProvider.user_id == uuid.UUID(user_id), AiProvider.provider == provider_id)
    with worker_session(uuid.UUID(user_id)) as db:
        row = db.scalar(mine.with_for_update())
        if row is None or row.checked_at > datetime.now(UTC) - STALE_AFTER:
            return
        key = open_key(row)
        row.checked_at = datetime.now(UTC)
        db.commit()
    try:
        models = asyncio.run(list_models(PROVIDERS[provider_id], key))
    except AiFailure as failure:
        logger.info("Could not refresh the models of %s: %s", provider_id, failure.kind.value)
        return
    if not models:
        return
    with worker_session(uuid.UUID(user_id)) as db:
        if row := db.scalar(mine):
            row.models = [model.to_json() for model in models]
            db.commit()
