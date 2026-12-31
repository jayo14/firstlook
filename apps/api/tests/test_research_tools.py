import logging
import uuid
from typing import Any

import httpx
import pytest
from httpx import AsyncClient
from sqlalchemy import select, text

from app.core.db import worker_session
from app.models import ServiceKey
from app.services.research import tools

KEY = "fc-a-very-secret-key-77aa"


class FakeTools:
    def __init__(self) -> None:
        self.status = 200
        self.body: Any = {"data": {"remainingCredits": 940}, "balance": 2490}
        self.seen: list[tuple[str, str]] = []

    def handle(self, request: httpx.Request) -> httpx.Response:
        if self.status == 0:
            raise httpx.ConnectError("down", request=request)
        key = request.headers.get("x-api-key") or request.headers["authorization"].removeprefix("Bearer ")
        self.seen.append((str(request.url), key))
        return httpx.Response(self.status, json=self.body)


@pytest.fixture
def fake(monkeypatch: pytest.MonkeyPatch) -> FakeTools:
    fake = FakeTools()
    monkeypatch.setattr(tools, "new_client", lambda: httpx.AsyncClient(transport=httpx.MockTransport(fake.handle)))
    return fake


async def connect(client: AsyncClient, tool: str = "firecrawl", key: str = KEY) -> httpx.Response:
    return await client.post("/research/tools", json={"tool": tool, "key": key})


async def saved(client: AsyncClient) -> dict[str, Any]:
    return {tool["id"]: tool["key"] for tool in (await client.get("/research/tools")).json()}


async def test_working_keys_are_saved_with_their_credits(ada: AsyncClient, fake: FakeTools) -> None:
    assert await saved(ada) == {"firecrawl": None, "serper": None}
    assert (await connect(ada, key=f" {KEY}\n")).status_code == 200
    assert (await connect(ada, "serper", "serper-secret-1234")).status_code == 200
    assert await saved(ada) == {
        "firecrawl": {"key_hint": "77aa", "refused": False, "credits_left": 940},
        "serper": {"key_hint": "1234", "refused": False, "credits_left": 2490},
    }
    assert fake.seen == [
        ("https://api.firecrawl.dev/v2/team/credit-usage", KEY),
        ("https://google.serper.dev/account", "serper-secret-1234"),
    ]


@pytest.mark.parametrize(
    ("body", "left"),
    [({}, None), ([], None), ({"data": {"remainingCredits": "x"}}, None), ({"data": {"remainingCredits": 0}}, 0),
     ({"data": {"remainingCredits": -3.5}}, 0)],
)  # fmt: skip
async def test_a_key_counts_whatever_is_said_about_credits(
    ada: AsyncClient, fake: FakeTools, body: Any, left: int | None
) -> None:
    fake.body = body
    assert (await connect(ada)).json()["credits_left"] == left


@pytest.mark.parametrize(
    ("status", "code"),
    [(401, "tool_refused"), (403, "tool_refused"), (500, "tool_failed"), (302, "tool_failed"), (0, "tool_failed")],
)
async def test_keys_that_are_not_proven_are_not_saved(
    ada: AsyncClient, fake: FakeTools, status: int, code: str
) -> None:
    fake.status = status
    response = await connect(ada)
    assert response.status_code == 422 and response.json()["error"]["code"] == code
    assert KEY not in response.text and (await saved(ada))["firecrawl"] is None


async def test_an_outage_does_not_mark_a_key_as_refused(ada: AsyncClient, fake: FakeTools) -> None:
    await connect(ada)
    for status, refused in ((500, False), (401, True), (500, True), (200, False)):
        fake.status = status
        await ada.post("/research/tools/firecrawl/test")
        assert (await saved(ada))["firecrawl"]["refused"] is refused


async def test_keys_stay_private(
    ada: AsyncClient, ben: AsyncClient, fake: FakeTools, caplog: pytest.LogCaptureFixture
) -> None:
    caplog.set_level(logging.DEBUG)
    assert KEY not in (await connect(ada)).text
    assert KEY not in (await ada.get("/research/tools")).text and KEY not in caplog.text
    with worker_session(uuid.UUID((await ada.get("/me")).json()["id"])) as db:
        assert KEY not in str(db.execute(text("select service_keys::text from service_keys")).scalar_one())
        assert tools.open_tool_key(db.scalars(select(ServiceKey)).one()).get_secret_value() == KEY
    assert (await saved(ben))["firecrawl"] is None
    assert (await ben.delete("/research/tools/firecrawl")).status_code == 404
    assert (await ada.delete("/research/tools/firecrawl")).status_code == 204
    assert (await saved(ada))["firecrawl"] is None


async def test_unknown_tools_are_refused(ada: AsyncClient, fake: FakeTools) -> None:
    assert (await connect(ada, "http://127.0.0.1")).status_code == 404 and not fake.seen
