import os
import tempfile

os.environ.update(
    ENVIRONMENT="test",
    DATABASE_URL=os.environ.get("TEST_DATABASE_URL", "postgresql://firstlook:firstlook@127.0.0.1:5432/firstlook_test"),
    REDIS_URL=os.environ.get("TEST_REDIS_URL", "redis://127.0.0.1:6379/9"),
    WEB_ORIGIN="http://testserver",
    PROXY_SECRET="test-proxy-secret",
    EMAIL_BACKEND="console",
    STORAGE_BACKEND="local",
    MEDIA_ROOT=tempfile.mkdtemp(prefix="firstlook-test-"),
)

import io
from collections.abc import AsyncIterator, Awaitable, Callable

import pytest
from alembic import command
from alembic.config import Config
from httpx import ASGITransport, AsyncClient
from PIL import Image
from sqlalchemy import text

from app.core.db import get_async_engine, get_sync_engine
from app.core.rate_limit import get_redis
from app.main import app
from app.worker import tasks
from app.worker.celery_app import celery_app
from tests.fake_ai import FakeAi, install

ORIGIN = {"Origin": "http://testserver"}
SignIn = Callable[[str], Awaitable[AsyncClient]]


@pytest.fixture(scope="session", autouse=True)
def _database() -> None:
    config = Config("alembic.ini")
    with get_sync_engine().begin() as connection:
        connection.execute(text("drop schema public cascade"))
        connection.execute(text("create schema public"))
    command.upgrade(config, "head")
    celery_app.conf.task_always_eager = True


@pytest.fixture(autouse=True)
async def _clean() -> None:
    async with get_async_engine().begin() as connection:
        await connection.execute(text("truncate users, login_tokens, areas, area_queries, places, top_places cascade"))
    await get_redis().flushdb()


@pytest.fixture
def outbox(monkeypatch: pytest.MonkeyPatch) -> list[tuple[str, str]]:
    sent: list[tuple[str, str]] = []
    monkeypatch.setattr(tasks, "send_email", lambda to, subject, body: sent.append((to, body)))
    return sent


def new_client() -> AsyncClient:
    return AsyncClient(transport=ASGITransport(app=app), base_url="http://testserver", headers=ORIGIN)


@pytest.fixture
async def anonymous() -> AsyncIterator[AsyncClient]:
    async with new_client() as client:
        yield client


@pytest.fixture
async def sign_in(outbox: list[tuple[str, str]]) -> AsyncIterator[SignIn]:
    clients: list[AsyncClient] = []

    async def _sign_in(email: str) -> AsyncClient:
        client = new_client()
        clients.append(client)
        assert (await client.post("/auth/magic-link", json={"email": email})).status_code == 202
        response = await client.post("/auth/verify", json={"token": link_token(outbox)})
        assert response.status_code == 204
        return client

    yield _sign_in
    for client in clients:
        await client.aclose()


@pytest.fixture
async def ada(sign_in: SignIn) -> AsyncClient:
    client = await sign_in("ada@example.com")
    await client.patch("/me", json={"display_name": "Ada", "whatsapp_number": "0803 000 0001"})
    return client


@pytest.fixture
async def ben(sign_in: SignIn) -> AsyncClient:
    return await sign_in("ben@example.com")


def link_token(outbox: list[tuple[str, str]]) -> str:
    return outbox[-1][1].split("/auth/verify#")[1].split()[0]


def lead_body(**changes: object) -> dict[str, object]:
    return {
        "business_name": "Royal Hall",
        "niche": "event_centre",
        "area": "Ikorodu",
        "phone": "0803 000 0014",
        **changes,
    }


def payment_body(**changes: object) -> dict[str, object]:
    return {
        "client_name": "Royal Hall",
        "scope": "One-page website",
        "currency": "NGN",
        "total": 150000,
        "deposit_percent": 50,
        **changes,
    }


async def add_lead(client: AsyncClient, **changes: object) -> dict[str, object]:
    response = await client.post("/leads", json=lead_body(**changes))
    assert response.status_code == 201, response.text
    return response.json()


async def publish_preview(client: AsyncClient, lead_id: object) -> dict[str, object]:
    assert (await client.post(f"/leads/{lead_id}/preview")).status_code == 200
    response = await client.post(f"/leads/{lead_id}/preview/publish")
    assert response.status_code == 200, response.text
    return response.json()


def photo_bytes(size: tuple[int, int] = (2000, 1200), image_format: str = "JPEG") -> bytes:
    image = Image.new("RGB", size, (150, 90, 60))
    exif = Image.Exif()
    exif[0x010E] = "SECRET-LOCATION"
    buffer = io.BytesIO()
    image.save(buffer, format=image_format, exif=exif)
    return buffer.getvalue()


@pytest.fixture
def ai(monkeypatch: pytest.MonkeyPatch) -> FakeAi:
    return install(monkeypatch)
