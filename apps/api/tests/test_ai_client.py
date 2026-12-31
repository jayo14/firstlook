from collections.abc import Callable
from typing import Any

import httpx
import pytest
from pydantic import SecretStr

from app.services.ai import client
from app.services.ai.client import AiFailure, FailureKind
from app.services.ai.registry import PROVIDERS, read_models

KEY = SecretStr("gsk_a-secret-key-1234")
GROQ = PROVIDERS["groq"]


def answer(monkeypatch: pytest.MonkeyPatch, handler: Callable[[httpx.Request], httpx.Response]) -> None:
    transport = httpx.MockTransport(handler)
    monkeypatch.setattr(client, "new_client", lambda: httpx.AsyncClient(transport=transport, follow_redirects=False))


async def ask() -> str:
    return await client.chat(GROQ, KEY, "m", [{"role": "user", "content": "Hi"}], 5)


@pytest.mark.parametrize(
    ("status", "body", "headers", "kind", "rest"),
    [
        (401, {"error": KEY.get_secret_value()}, {}, FailureKind.REFUSED, 60),
        (400, {"error": "API key not valid. Pass a valid key."}, {}, FailureKind.REFUSED, 60),
        (400, [{"error": {"message": "Please pass a valid API key"}}], {}, FailureKind.REFUSED, 60),
        (400, {"error": "bad request"}, {}, FailureKind.BROKEN, 60),
        (402, {}, {}, FailureKind.NO_CREDIT, 60),
        (403, {}, {}, FailureKind.MISSING, 60),
        (404, {}, {}, FailureKind.MISSING, 60),
        (429, {}, {"retry-after": "12.4"}, FailureKind.LIMITED, 12),
        (429, {}, {"retry-after": "soon"}, FailureKind.LIMITED, 60),
        (429, {}, {"retry-after": "nan"}, FailureKind.LIMITED, 60),
        (429, {}, {"retry-after": "9999999"}, FailureKind.LIMITED, 86400),
        (429, {"error": {"code": "insufficient_quota"}}, {}, FailureKind.NO_CREDIT, 60),
        (500, {}, {}, FailureKind.BROKEN, 60),
        (302, {}, {"location": "https://evil.example"}, FailureKind.BROKEN, 60),
        (200, {}, {}, FailureKind.BROKEN, 60),
        (200, {"choices": []}, {}, FailureKind.BROKEN, 60),
        (200, {"choices": [{"message": {"content": None}}]}, {}, FailureKind.BROKEN, 60),
        (200, {"choices": [{"message": {"content": "  "}}]}, {}, FailureKind.BROKEN, 60),
    ],
)
async def test_failures_are_sorted(
    monkeypatch: pytest.MonkeyPatch, status: int, body: Any, headers: dict[str, str], kind: FailureKind, rest: int
) -> None:
    seen: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request.url.host)
        return httpx.Response(status, json=body, headers=headers)

    answer(monkeypatch, handler)
    with pytest.raises(AiFailure) as caught:
        await ask()
    assert (caught.value.kind, caught.value.retry_after) == (kind, rest)
    assert seen == ["api.groq.com"]
    assert KEY.get_secret_value() not in repr(caught.value)


async def test_a_lost_connection_does_not_carry_the_key(monkeypatch: pytest.MonkeyPatch) -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("no route", request=request)

    answer(monkeypatch, handler)
    with pytest.raises(AiFailure) as caught:
        await ask()
    assert caught.value.kind == FailureKind.BROKEN and caught.value.__cause__ is None


async def test_a_public_list_does_not_prove_a_key(monkeypatch: pytest.MonkeyPatch) -> None:
    answer(monkeypatch, lambda request: httpx.Response(401 if request.url.path.endswith("/key") else 200, json={}))
    with pytest.raises(AiFailure) as caught:
        await client.list_models(PROVIDERS["openrouter"], KEY)
    assert caught.value.kind == FailureKind.REFUSED


def ids(provider: str, *items: Any) -> list[str]:
    data = [item if isinstance(item, dict) else {"id": item} for item in items]
    return [model.id for model in read_models(PROVIDERS[provider], {"data": data})]


def priced(model_id: str, price: str) -> dict[str, Any]:
    return {"id": model_id, "pricing": {"prompt": price, "completion": price}}


def test_free_writers_come_first() -> None:
    assert ids(
        "openrouter", priced("a/qwen3.8", "0.01"), priced("z/unknown:free", "0"), priced("b/gpt-oss-120b:free", "0"),
        priced("openrouter/auto", "-1"),
    ) == ["b/gpt-oss-120b:free", "z/unknown:free", "a/qwen3.8"]  # fmt: skip
    assert ids("groq", "whisper-large", "llama-guard-4", "openai/gpt-oss-20b", "openai/gpt-oss-120b") == [
        "openai/gpt-oss-120b",
        "openai/gpt-oss-20b",
    ]
    assert ids("openai", "gpt-5.2", "gpt-5-mini-2025-08-07", "gpt-5-mini", "gpt-5-nano", "tts-1")[:3] == [
        "gpt-5-nano",
        "gpt-5-mini",
        "gpt-5-mini-2025-08-07",
    ]
    assert ids("gemini", "models/gemini-3-pro", "models/gemini-3.8-flash")[0] == "gemini-3.8-flash"


@pytest.mark.parametrize("body", [None, [], {}, {"data": None}, {"data": ["x", {"id": 5}, {"name": "x"}]}])
def test_odd_lists_are_empty(body: Any) -> None:
    assert read_models(GROQ, body) == []
