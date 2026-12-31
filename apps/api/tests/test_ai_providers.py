import logging
import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

import pytest
from httpx import AsyncClient
from sqlalchemy import select, text, update

from app.core.db import worker_session
from app.models import AiProvider
from tests.fake_ai import FakeAi

KEY = "gsk_a-very-secret-key-9f2a"


async def connect(client: AsyncClient, provider: str = "groq", key: str = KEY) -> dict[str, Any]:
    response = await client.post("/ai/providers", json={"provider": provider, "key": key})
    assert response.status_code == 200, response.text
    return response.json()


async def overview(client: AsyncClient) -> list[dict[str, Any]]:
    return (await client.get("/ai/providers")).json()["connected"]


def chosen(provider: dict[str, Any]) -> list[str]:
    return [model["id"] for model in provider["chosen"]]


async def owner(client: AsyncClient) -> uuid.UUID:
    return uuid.UUID((await client.get("/me")).json()["id"])


async def test_a_working_key_is_saved_with_three_models(ada: AsyncClient, ai: FakeAi) -> None:
    ai.replies["qwen/qwen3-32b"] = 500
    groq = await connect(ada, key=f"  {KEY}\n")
    assert groq["key_hint"] == "9f2a" and len(groq["models"]) == 4
    # Best first, only those that answered, and one that reads images.
    assert chosen(groq) == ["openai/gpt-oss-120b", "llama-4-scout", "openai/gpt-oss-20b"]
    assert all(model["free"] for model in groq["chosen"]) and any(model["images"] for model in groq["chosen"])
    assert ai.keys == {KEY}
    assert [item["provider"] for item in await overview(ada)] == ["groq"]


async def test_one_choice_reads_images_when_it_can(ada: AsyncClient, ai: FakeAi) -> None:
    ai.models("api.groq.com", "gpt-oss-120b", "qwen3-32b", "deepseek-v4", "llama-4-scout")
    assert chosen(await connect(ada)) == ["gpt-oss-120b", "qwen3-32b", "llama-4-scout"]


async def test_paid_models_are_marked(ada: AsyncClient, ai: FakeAi) -> None:
    openai = await connect(ada, "openai")
    assert chosen(openai) == ["gpt-5-nano", "gpt-5-mini"] and not openai["chosen"][0]["free"]


@pytest.mark.parametrize(
    ("status", "code"), [(401, "ai_refused"), (402, "ai_no_credit"), (429, "ai_limited"), (404, "ai_missing")]
)
async def test_a_list_does_not_prove_a_key(ada: AsyncClient, ai: FakeAi, status: int, code: str) -> None:
    for model in ("openai/gpt-oss-120b", "qwen/qwen3-32b", "openai/gpt-oss-20b", "llama-4-scout"):
        ai.replies[model] = status
    response = await ada.post("/ai/providers", json={"provider": "groq", "key": KEY})
    assert response.status_code == 422 and response.json()["error"]["code"] == code
    assert KEY not in response.text and await overview(ada) == []


@pytest.mark.parametrize("key", ["", "short", "two words-in-it", "gsk_ключ-ключ", "gsk_line\nbreak-in-it", "x" * 401])
async def test_text_that_is_not_a_key_is_refused(ada: AsyncClient, ai: FakeAi, key: str) -> None:
    response = await ada.post("/ai/providers", json={"provider": "groq", "key": key})
    assert response.status_code == 422 and "key" in response.json()["error"]["fields"]
    assert not ai.keys and (len(key) < 6 or key not in response.text)


async def test_unknown_providers_are_refused(ada: AsyncClient, ai: FakeAi) -> None:
    assert (await ada.post("/ai/providers", json={"provider": "http://127.0.0.1", "key": KEY})).status_code == 404


async def test_the_key_is_never_shown_or_logged(ada: AsyncClient, ai: FakeAi, caplog: pytest.LogCaptureFixture) -> None:
    caplog.set_level(logging.DEBUG)
    await connect(ada)
    ai.replies["openai/gpt-oss-120b"] = 401
    pages = [
        await ada.get("/ai/providers"),
        await ada.post("/ai/providers/groq/test"),
        await ada.patch("/ai/providers/groq", json={"enabled": False}),
    ]
    assert all(KEY not in page.text for page in pages) and KEY not in caplog.text
    with worker_session(await owner(ada)) as db:
        assert KEY not in str(db.execute(text("select ai_providers::text from ai_providers")).scalar_one())
        assert KEY.encode() not in db.scalars(select(AiProvider)).one().key_data


async def test_a_sealed_key_moved_to_another_account_does_not_open(
    ada: AsyncClient, ben: AsyncClient, ai: FakeAi
) -> None:
    await connect(ada)
    await connect(ben, key="gsk_the-key-of-ben-0000")
    with worker_session(await owner(ada)) as db:
        stolen = db.scalars(select(AiProvider)).one()
    with worker_session(await owner(ben)) as db:
        db.execute(update(AiProvider).values(key_data=stolen.key_data, key_nonce=stolen.key_nonce))
        db.commit()
    lead = (
        await ben.post(
            "/leads", json={"business_name": "X", "niche": "salon_food", "area": "Y", "phone": "0803 000 0099"}
        )
    ).json()
    ai.keys.clear()
    response = await ben.post(f"/leads/{lead['id']}/rewrite", json={})
    assert response.status_code == 502 and "add the key again" in response.json()["error"]["message"] and not ai.keys


async def test_accounts_are_separate(ada: AsyncClient, ben: AsyncClient, ai: FakeAi) -> None:
    await connect(ada)
    assert await overview(ben) == []
    assert (await ben.delete("/ai/providers/groq")).status_code == 404
    assert (await ben.patch("/ai/providers/groq", json={"enabled": False})).status_code == 404
    assert len(await overview(ada)) == 1


async def test_order_models_and_removal(ada: AsyncClient, ai: FakeAi) -> None:
    await connect(ada)
    await connect(ada, "openai")
    assert (await ada.put("/ai/providers/order", json={"providers": ["openai", "groq"]})).status_code == 204
    assert [item["provider"] for item in await overview(ada)] == ["openai", "groq"]

    changed = await ada.patch(
        "/ai/providers/groq", json={"models": ["llama-4-scout", "qwen/qwen3-32b", "llama-4-scout"]}
    )
    assert chosen(changed.json()) == ["llama-4-scout", "qwen/qwen3-32b"]
    for models in (["made-up"], []):
        assert (await ada.patch("/ai/providers/groq", json={"models": models})).status_code == 422

    # A new key keeps its place.
    assert (await connect(ada, "openai", "sk-another-key-7777"))["key_hint"] == "7777"
    assert [item["provider"] for item in await overview(ada)] == ["openai", "groq"]
    assert (await ada.delete("/ai/providers/openai")).status_code == 204
    assert [item["provider"] for item in await overview(ada)] == ["groq"]


async def test_testing_again_brings_a_refused_key_back(ada: AsyncClient, ai: FakeAi) -> None:
    await connect(ada)
    ai.replies["openai/gpt-oss-120b"] = 401
    assert (await ada.post("/ai/providers/groq/test")).status_code == 422
    assert (await overview(ada))[0]["refused"] is True
    ai.replies.clear()
    assert (await ada.post("/ai/providers/groq/test")).json()["refused"] is False


async def test_key_tests_are_limited(ada: AsyncClient, ai: FakeAi) -> None:
    for _ in range(10):
        await connect(ada)
    assert (await ada.post("/ai/providers", json={"provider": "groq", "key": KEY})).status_code == 429


async def test_old_lists_are_read_again(ada: AsyncClient, ai: FakeAi) -> None:
    await connect(ada)
    with worker_session(await owner(ada)) as db:
        db.execute(update(AiProvider).values(checked_at=datetime.now(UTC) - timedelta(days=2)))
        db.commit()
    ai.models("api.groq.com", "openai/gpt-oss-20b", "brand-new")
    await ada.get("/ai/providers")
    groq = (await overview(ada))[0]
    assert {model["id"] for model in groq["models"]} == {"openai/gpt-oss-20b", "brand-new"}
    # A choice the provider dropped stays visible, and is marked.
    assert {model["id"]: model["missing"] for model in groq["chosen"]} == {
        "openai/gpt-oss-120b": True,
        "qwen/qwen3-32b": True,
        "llama-4-scout": True,
    }
