"""The only way FirstLook asks AI for anything. Walks the person's providers and models until one does the job."""

import asyncio
import json
import re
import uuid
from collections.abc import Callable
from dataclasses import dataclass
from typing import Any

from pydantic import SecretStr
from sqlalchemy import update
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError
from app.core.secrets import SecretError
from app.models import AiProvider
from app.services.ai.client import AiFailure, FailureKind, chat
from app.services.ai.providers import list_connected, open_key
from app.services.ai.registry import PROVIDERS
from app.services.ai.rests import rest_left, start_rest

_TRY_SECONDS = 30
_TASK_SECONDS = 90
_NO_CREDIT_REST = 3600

_REASONS = {
    FailureKind.REFUSED: "key refused",
    FailureKind.NO_CREDIT: "out of credit",
    FailureKind.LIMITED: "limit reached",
    FailureKind.MISSING: "model not available",
    FailureKind.BROKEN: "no usable answer",
}


class UnusableReply(Exception):  # noqa: N818
    """The model answered, but not with something we can use."""


@dataclass(frozen=True)
class Task[T]:
    system: str
    prompt: str
    # Raises UnusableReply when another model should try.
    parse: Callable[[str], T]
    needs_images: bool = False


@dataclass(frozen=True)
class Answer[T]:
    value: T
    provider: str
    model: str


def read_json(text: str) -> dict[str, Any]:
    """Find the JSON object in a reply, even with thinking, code fences or chat around it."""
    text = re.sub(r"<think>.*?</think>", "", text, flags=re.DOTALL)
    decoder = json.JSONDecoder()
    for match in re.finditer(r"\{", text):
        try:
            value, _ = decoder.raw_decode(text, match.start())
        except ValueError:
            continue
        if isinstance(value, dict):
            return value
    raise UnusableReply("no JSON object")


@dataclass(frozen=True)
class _Candidate:
    provider: str
    key: SecretStr
    models: list[str]


async def _candidates(db: AsyncSession, user_id: uuid.UUID, needs_images: bool) -> tuple[list[_Candidate], list[str]]:
    rows = await list_connected(db, user_id)
    if not rows:
        raise AppError(409, "no_ai", "Connect an AI provider in Settings first.")
    found, reasons = [], []
    for row in rows:
        name = PROVIDERS[row.provider].name
        known = {model["id"]: model for model in row.models}
        models = [item for item in row.chosen if item in known and (known[item]["images"] or not needs_images)]
        if not row.enabled:
            reasons.append(f"{name}: turned off")
        elif row.refused:
            reasons.append(f"{name}: key refused")
        elif not models:
            reasons.append(f"{name}: no suitable model")
        else:
            try:
                found.append(_Candidate(row.provider, open_key(row), models))
            except SecretError:
                reasons.append(f"{name}: add the key again")
    await db.commit()  # Do not hold a database connection while waiting for providers.
    return found, reasons


async def run[T](db: AsyncSession, user_id: uuid.UUID, task: Task[T]) -> Answer[T]:
    candidates, reasons = await _candidates(db, user_id, task.needs_images)
    messages = [{"role": "system", "content": task.system}, {"role": "user", "content": task.prompt}]
    clock = asyncio.get_running_loop().time
    deadline = clock() + _TASK_SECONDS

    for candidate in candidates:
        provider = PROVIDERS[candidate.provider]
        if await rest_left(user_id, provider.id):
            reasons.append(f"{provider.name}: resting after a limit")
            continue
        reason = "limit reached"
        for model in candidate.models:
            left = deadline - clock()
            if left < 1:
                reason = "ran out of time"
                break
            if await rest_left(user_id, provider.id, model):
                continue
            try:
                text = await chat(provider, candidate.key, model, messages, min(_TRY_SECONDS, left))
                return Answer(task.parse(text), provider.id, model)
            except UnusableReply:
                reason = _REASONS[FailureKind.BROKEN]
            except AiFailure as failure:
                reason = _REASONS[failure.kind]
                if failure.kind == FailureKind.LIMITED:
                    await start_rest(user_id, provider.id, failure.retry_after, model)
                elif failure.kind == FailureKind.NO_CREDIT:
                    await start_rest(user_id, provider.id, _NO_CREDIT_REST)
                    break
                elif failure.kind == FailureKind.REFUSED:
                    await _mark_refused(db, user_id, provider.id, candidate.key)
                    break
        reasons.append(f"{provider.name}: {reason}")
    raise AppError(502, "ai_failed", f"No AI model could do this. {'. '.join(reasons)}. Check them in Settings.")


async def _mark_refused(db: AsyncSession, user_id: uuid.UUID, provider: str, key: SecretStr) -> None:
    # Only the key that failed. The person may have replaced it while this was running.
    hint = key.get_secret_value()[-4:]
    await db.execute(
        update(AiProvider)
        .where(AiProvider.user_id == user_id, AiProvider.provider == provider, AiProvider.key_hint == hint)
        .values(refused=True)
    )
    await db.commit()
