import json
from typing import Any

import httpx
import pytest
from httpx import AsyncClient
from redis.exceptions import ConnectionError as RedisDown

from app.services.ai import rests
from app.services.ai.run import UnusableReply, read_json
from app.services.ai.writing import Copy, find_invented_claim
from tests.conftest import add_lead
from tests.fake_ai import FakeAi
from tests.test_ai_providers import connect, overview

A, B, C = "openai/gpt-oss-120b", "qwen/qwen3-32b", "openai/gpt-oss-20b"
GOOD = json.dumps({"headline": "A hall in Ikorodu", "subheadline": "Ask for a date", "about": ""})
FACTS = {"business_name": "Royal Hall", "capacity": "300 guests", "offers": ["Hall hire, ₦150,000"]}


@pytest.fixture
async def ready(ada: AsyncClient, ai: FakeAi) -> str:
    """Groq with three models, then OpenAI, and a lead to write for."""
    ai.models("api.groq.com", A, B, C)
    await connect(ada)
    await connect(ada, "openai", "sk-the-second-key-1111")
    ai.asked.clear()
    ai.replies.update({"gpt-5-nano": GOOD, A: GOOD, B: GOOD, C: GOOD})
    return str((await add_lead(ada))["id"])


async def rewrite(client: AsyncClient, lead_id: str) -> httpx.Response:
    return await client.post(f"/leads/{lead_id}/rewrite", json={"capacity": "300 guests"})


@pytest.mark.parametrize(
    ("reply", "asked"),
    [
        (GOOD, [A]),
        (500, [A, B]),
        (404, [A, B]),
        (403, [A, B]),
        (429, [A, B]),
        ("Sure! Here you go.", [A, B]),
        ('{"headline": "Only ₦5,000", "subheadline": "", "about": ""}', [A, B]),
        (402, [A, "gpt-5-nano"]),
        (401, [A, "gpt-5-nano"]),
    ],
)
async def test_the_next_one_takes_over(ada: AsyncClient, ai: FakeAi, ready: str, reply: Any, asked: list[str]) -> None:
    ai.replies[A] = reply
    response = await rewrite(ada, ready)
    assert response.status_code == 200, response.text
    assert ai.asked == asked and response.json()["model"] == asked[-1]
    assert response.json()["headline"] == "A hall in Ikorodu"
    assert (await overview(ada))[0]["refused"] is (reply == 401)


async def test_limited_models_and_providers_rest(ada: AsyncClient, ai: FakeAi, ready: str) -> None:
    ai.replies[A] = httpx.Response(429, headers={"retry-after": "50"}, json={})
    await rewrite(ada, ready)
    ai.asked.clear()
    ai.replies[B] = 402
    await rewrite(ada, ready)
    assert ai.asked == [B, "gpt-5-nano"]
    ai.asked.clear()
    await rewrite(ada, ready)
    assert ai.asked == ["gpt-5-nano"]
    assert 3000 < (await overview(ada))[0]["resting_seconds"] <= 3600


async def test_every_failure_is_named_without_the_key(ada: AsyncClient, ai: FakeAi, ready: str) -> None:
    ai.replies.update({A: 401, "gpt-5-nano": 429, "gpt-5-mini": 429})
    response = await rewrite(ada, ready)
    message = response.json()["error"]["message"]
    assert response.status_code == 502 and "Groq: key refused" in message and "OpenAI: limit reached" in message
    assert "secret" not in response.text


async def test_providers_that_are_off_are_not_asked(ada: AsyncClient, ai: FakeAi, ready: str) -> None:
    await ada.patch("/ai/providers/groq", json={"enabled": False})
    assert (await rewrite(ada, ready)).json()["provider"] == "OpenAI"


async def test_nothing_connected_says_so(ada: AsyncClient, ai: FakeAi) -> None:
    response = await rewrite(ada, str((await add_lead(ada))["id"]))
    assert response.status_code == 409 and response.json()["error"]["code"] == "no_ai"


async def test_work_goes_on_without_redis(
    ada: AsyncClient, ai: FakeAi, ready: str, monkeypatch: pytest.MonkeyPatch
) -> None:
    class Down:
        def __getattr__(self, _: str) -> Any:
            raise RedisDown

    monkeypatch.setattr(rests, "get_redis", Down)
    ai.replies[A] = 429
    assert (await rewrite(ada, ready)).status_code == 200


async def test_another_persons_lead_is_not_written_for(ben: AsyncClient, ai: FakeAi, ready: str) -> None:
    assert (await rewrite(ben, ready)).status_code == 404


@pytest.mark.parametrize(
    "text",
    [
        '{"a": 1}',
        '```json\n{"a": 1}\n```',
        'Here: {"a": 1} Enjoy!',
        '<think>{"b": 2} hmm</think>{"a": 1}',
        '{oops {"a": 1}',
    ],
)
def test_json_is_found_in_chatty_replies(text: str) -> None:
    assert read_json(text) == {"a": 1}


@pytest.mark.parametrize("text", ["", "no", "[1]", '{"a": '])
def test_replies_without_json_are_unusable(text: str) -> None:
    with pytest.raises(UnusableReply):
        read_json(text)


@pytest.mark.parametrize(
    ("about", "is_invented"),
    [
        ("Trusted by families for years.", True),
        ("Rated by our guests.", True),
        ("Serving Ikorodu since 1998.", True),
        ("Room for 500 guests.", True),
        ("From ₦20,000 a day.", True),
        ("An award-winning venue.", True),
        ("Room for 300 guests, with parking.", False),
        ("Hall hire is ₦150,000.", False),
        ("Send a message to visit.", False),
    ],
)
def test_invented_claims_are_found(about: str, is_invented: bool) -> None:
    copy = Copy(headline="A hall in Ikorodu", subheadline="", about=about)
    assert (find_invented_claim(copy, FACTS) is not None) is is_invented
