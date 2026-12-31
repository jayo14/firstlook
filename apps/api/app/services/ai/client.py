"""Talk to an AI provider. Failures say what happened, and never hold the key or the provider's own text."""

import asyncio
from datetime import UTC, datetime
from email.utils import parsedate_to_datetime
from enum import StrEnum
from typing import Any

import httpx
from pydantic import SecretStr

from app.services.ai.registry import Model, Provider, read_models

_LIST_SECONDS = 15
_DEFAULT_REST = 60
_LONGEST_REST = 24 * 3600


class FailureKind(StrEnum):
    REFUSED = "refused"
    NO_CREDIT = "no_credit"
    LIMITED = "limited"
    MISSING = "missing"
    BROKEN = "broken"


class AiFailure(Exception):  # noqa: N818
    def __init__(self, kind: FailureKind, retry_after: int = _DEFAULT_REST) -> None:
        super().__init__(kind.value)
        self.kind = kind
        self.retry_after = retry_after


def new_client() -> httpx.AsyncClient:
    # Following a redirect could carry the key to another address.
    return httpx.AsyncClient(follow_redirects=False, timeout=None)  # noqa: S113 - every call has its own limit


def _rest_seconds(response: httpx.Response) -> int:
    value = response.headers.get("retry-after", "")
    try:
        seconds = float(value)
    except ValueError:
        try:
            seconds = (parsedate_to_datetime(value) - datetime.now(UTC)).total_seconds()
        except (TypeError, ValueError):
            return _DEFAULT_REST
    return int(min(max(seconds, 1), _LONGEST_REST)) if seconds == seconds else _DEFAULT_REST


def _failure(response: httpx.Response) -> AiFailure:
    detail = response.text[:4000].lower()
    match response.status_code:
        case 401:
            return AiFailure(FailureKind.REFUSED)
        # Gemini answers 400 for a bad key.
        case 400 if any(text in detail for text in ("api key not valid", "valid api key", "api_key_invalid")):
            return AiFailure(FailureKind.REFUSED)
        case 402:
            return AiFailure(FailureKind.NO_CREDIT)
        case 429 if "insufficient_quota" in detail:
            return AiFailure(FailureKind.NO_CREDIT)
        case 429:
            return AiFailure(FailureKind.LIMITED, _rest_seconds(response))
        # Some providers answer 403 for one model or one prompt, so it does not prove that the key is bad.
        case 403 | 404 | 410:
            return AiFailure(FailureKind.MISSING)
        case _:
            return AiFailure(FailureKind.BROKEN)


async def _call(
    provider: Provider, key: SecretStr, method: str, path: str, *, seconds: float, body: dict[str, Any] | None = None
) -> Any:
    headers = {"Authorization": f"Bearer {key.get_secret_value()}"}
    try:
        async with asyncio.timeout(seconds), new_client() as client:
            response = await client.request(method, f"{provider.address}{path}", headers=headers, json=body)
    except (httpx.HTTPError, TimeoutError):
        # The original error holds the request, and the request holds the key.
        raise AiFailure(FailureKind.BROKEN) from None
    if response.status_code != 200:
        raise _failure(response)
    try:
        return response.json()
    except ValueError:
        raise AiFailure(FailureKind.BROKEN) from None


async def list_models(provider: Provider, key: SecretStr) -> list[Model]:
    if provider.key_check:
        await _call(provider, key, "GET", provider.key_check, seconds=_LIST_SECONDS)
    return read_models(provider, await _call(provider, key, "GET", "/models", seconds=_LIST_SECONDS))


async def chat(provider: Provider, key: SecretStr, model: str, messages: list[dict[str, Any]], seconds: float) -> str:
    body = {"model": model, "messages": messages}
    reply = await _call(provider, key, "POST", "/chat/completions", seconds=seconds, body=body)
    try:
        text = reply["choices"][0]["message"]["content"]
    except (KeyError, IndexError, TypeError):
        raise AiFailure(FailureKind.BROKEN) from None
    if not isinstance(text, str) or not text.strip():
        raise AiFailure(FailureKind.BROKEN)
    return text
