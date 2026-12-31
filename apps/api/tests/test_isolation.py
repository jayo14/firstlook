"""Checks on the database itself, below the API's own user filters."""

import base64
import uuid
from datetime import UTC, datetime, timedelta

import pytest
from httpx import AsyncClient
from pydantic import ValidationError
from sqlalchemy import select, text, update
from sqlalchemy.exc import DBAPIError

from app.core.config import Settings
from app.core.db import worker_session
from app.models import Lead, Photo, Preview
from app.worker.tasks import purge_expired
from tests.conftest import add_lead, photo_bytes, publish_preview

TENANT_TABLES = (
    "leads", "photos", "previews", "pitches", "lead_events", "preview_views", "payment_requests", "saved_searches",
    "ai_providers", "service_keys",
)  # fmt: skip


async def test_every_tenant_table_forces_row_security() -> None:
    with worker_session() as db:
        rows = db.execute(text("select relname from pg_class where relrowsecurity and relforcerowsecurity"))
        assert set(rows.scalars()) == set(TENANT_TABLES)
        assert db.scalar(text("select rolsuper or rolbypassrls from pg_roles where rolname = current_user")) is False


async def test_queries_without_a_filter_see_only_the_owner(ada: AsyncClient, ben: AsyncClient) -> None:
    lead_id = (await add_lead(ada))["id"]
    slug = (await publish_preview(ada, lead_id))["slug"]
    ada_id, ben_id = (await ada.get("/me")).json()["id"], (await ben.get("/me")).json()["id"]
    for viewer, seen in ((None, 0), (uuid.UUID(ben_id), 0), (uuid.UUID(ada_id), 1)):
        with worker_session(viewer) as db:
            assert len(db.scalars(select(Lead)).all()) == seen
            assert len(db.scalars(select(Preview)).all()) == seen
            # The scope has to survive a commit, which starts a new transaction.
            db.commit()
            assert len(db.scalars(select(Lead)).all()) == seen
    with worker_session() as db:
        db.info["public_slug"] = slug
        assert [item.slug for item in db.scalars(select(Preview))] == [slug]
        assert db.scalars(select(Lead)).all() == []


async def test_rows_cannot_be_written_for_someone_else(ada: AsyncClient, ben: AsyncClient) -> None:
    ada_id, ben_id = (await ada.get("/me")).json()["id"], (await ben.get("/me")).json()["id"]
    with worker_session(uuid.UUID(ben_id)) as db, pytest.raises(DBAPIError, match="row-level security"):
        db.add(Lead(user_id=uuid.UUID(ada_id), business_name="x", niche="event_centre", area="x", phone="1"))
        db.commit()


async def test_cleanup_marks_stuck_photos(ada: AsyncClient) -> None:
    lead_id = (await add_lead(ada))["id"]
    files = {"file": ("photo.jpg", photo_bytes((50, 50)), "image/jpeg")}
    await ada.post(f"/leads/{lead_id}/photos", files=files)
    owner = uuid.UUID((await ada.get("/me")).json()["id"])
    with worker_session(owner) as db:
        db.execute(update(Photo).values(status="PROCESSING", created_at=datetime.now(UTC) - timedelta(hours=1)))
        db.commit()
    purge_expired()
    assert (await ada.get(f"/leads/{lead_id}/photos")).json()[0]["status"] == "FAILED"


def test_unsafe_production_settings_are_refused() -> None:
    good = {
        "environment": "production",
        "database_url": "postgres://u:p@db/x",
        "redis_url": "redis://cache",
        "web_origin": "https://firstlook.example",
        "proxy_secret": "x" * 32,
        "email_backend": "resend",
        "resend_api_key": "key",
        "key_encryption_keys": f"1:{base64.b64encode(bytes(32)).decode()}",
    }
    assert Settings(_env_file=None, **good).session_cookie.startswith("__Host-")
    bad = [
        {"web_origin": "http://firstlook.example"},
        {"email_backend": "console"},
        {"proxy_secret": "short"},
        {"resend_api_key": ""},
        {"database_url": "mysql://db"},
        {"storage_backend": "s3"},
        {"key_encryption_keys": ""},
        {"key_encryption_keys": "1:c2hvcnQ="},
        {"key_encryption_keys": "not a key"},
        {"ai_test_url": "http://127.0.0.1:9"},
    ]
    for change in bad:
        with pytest.raises(ValidationError):
            Settings(_env_file=None, **{**good, **change})
