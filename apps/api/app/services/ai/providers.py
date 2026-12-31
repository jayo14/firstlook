"""Connect AI providers to an account, and keep their keys sealed."""

import asyncio
import uuid
from collections.abc import Sequence
from datetime import UTC, datetime, timedelta

from pydantic import SecretStr
from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError, not_found
from app.core.secrets import Sealed, current_version, seal, unseal
from app.models import AiProvider
from app.schemas import AiModelOut, AiProviderOut
from app.services.ai.client import AiFailure, FailureKind, chat, list_models
from app.services.ai.registry import PROVIDERS, Model, Provider
from app.services.ai.rests import end_rests, rest_left

WANTED = 3
_BATCHES = 3
_TRY_SECONDS = 20
_TEST_SECONDS = 60
_KEEP_MODELS = 400
STALE_AFTER = timedelta(days=1)
_HELLO = [{"role": "user", "content": "Reply with the word ok."}]


def _owner(user_id: uuid.UUID, provider: str) -> str:
    return f"{user_id}:{provider}"


def open_key(row: AiProvider) -> SecretStr:
    """Open the stored key. Seals it again when the master key has changed since."""
    owner = _owner(row.user_id, row.provider)
    key = unseal(Sealed(row.key_data, row.key_nonce, row.key_version), owner)
    if row.key_version != current_version():
        sealed = seal(key, owner)
        row.key_data, row.key_nonce, row.key_version = sealed.data, sealed.nonce, sealed.version
    return key


def problem(provider: Provider, failure: AiFailure) -> AppError:
    match failure.kind:
        case FailureKind.REFUSED:
            text = f"{provider.name} refused this key. Copy it again, or make a new one."
        case FailureKind.NO_CREDIT:
            text = f"This key works, but the {provider.name} account has no credit left."
        case FailureKind.LIMITED:
            text = f"This key is over its limit at {provider.name}. Try again later."
        case FailureKind.MISSING:
            text = f"{provider.name} does not let this key use any model that can write."
        case _:
            text = f"{provider.name} did not answer properly. Try again in a minute."
    return AppError(422, f"ai_{failure.kind.value}", text, fields={"key": text})


async def _answers(provider: Provider, key: SecretStr, model: Model) -> AiFailure | None:
    try:
        await chat(provider, key, model.id, _HELLO, _TRY_SECONDS)
    except AiFailure as failure:
        return failure
    return None


async def find_working(provider: Provider, key: SecretStr) -> tuple[list[Model], list[Model]]:
    """Return every model that can write, and up to three that really answered.

    A list of models is not proof. Some providers send it to anyone.
    """
    models = await list_models(provider, key)
    working: list[Model] = []
    failure = AiFailure(FailureKind.MISSING)

    async def test(batch: Sequence[Model]) -> list[Model]:
        nonlocal failure
        results = await asyncio.gather(*(_answers(provider, key, model) for model in batch))
        for result in filter(None, results):
            if result.kind in {FailureKind.REFUSED, FailureKind.NO_CREDIT}:
                raise result
            failure = result
        return [model for model, result in zip(batch, results, strict=True) if result is None]

    try:
        async with asyncio.timeout(_TEST_SECONDS):
            for start in range(0, WANTED * _BATCHES, WANTED):
                if len(working) < WANTED and (batch := models[start : start + WANTED]):
                    working += await test(batch)
            if working and not any(model.images for model in working):
                # Research reads photos, so one of the three should be able to.
                tried = models[: WANTED * _BATCHES]
                able = [model for model in models if model.images and model.free and model not in tried]
                able += [model for model in tried if model.images and model.free and model not in working]
                if found := await test(able[:WANTED]):
                    working = [*working[: WANTED - 1], found[0]]
    except TimeoutError:
        pass
    if not working:
        raise failure
    return models[:_KEEP_MODELS], working[:WANTED]


async def connect(db: AsyncSession, user_id: uuid.UUID, provider: Provider, key: SecretStr) -> AiProvider:
    """Test a key, then save it. Nothing is stored when it does not work."""
    await db.commit()  # Do not hold a database connection while waiting for the provider.
    try:
        models, working = await find_working(provider, key)
    except AiFailure as failure:
        raise problem(provider, failure) from None
    sealed = seal(key, _owner(user_id, provider.id))
    values = {
        "key_data": sealed.data,
        "key_nonce": sealed.nonce,
        "key_version": sealed.version,
        "key_hint": key.get_secret_value()[-4:],
        "enabled": True,
        "refused": False,
        "chosen": [model.id for model in working],
        "models": _to_json(models, working),
        "checked_at": datetime.now(UTC),
    }
    last = select(func.coalesce(func.max(AiProvider.position), -1) + 1).where(AiProvider.user_id == user_id)
    statement = insert(AiProvider).values(
        user_id=user_id, provider=provider.id, position=last.scalar_subquery(), **values
    )
    await db.execute(statement.on_conflict_do_update(constraint="ai_providers_user_provider_key", set_=values))
    await db.commit()
    await end_rests(user_id, provider.id, [model.id for model in models])
    return await get_provider(db, user_id, provider.id)


def _to_json(models: list[Model], extra: list[Model]) -> list[dict[str, object]]:
    return [model.to_json() for model in dict.fromkeys([*models, *extra])]


async def recheck(db: AsyncSession, user_id: uuid.UUID, provider_id: str) -> AiProvider:
    row = await get_provider(db, user_id, provider_id)
    provider, key = PROVIDERS[row.provider], open_key(row)
    await db.commit()
    models = [Model(**item) for item in row.models]
    failure: AiFailure | None = AiFailure(FailureKind.MISSING)
    for model in [item for name in row.chosen for item in models if item.id == name]:
        failure = await _answers(provider, key, model)
        if failure is None or failure.kind == FailureKind.REFUSED:
            break
    if failure is not None:
        row.refused = failure.kind == FailureKind.REFUSED
        await db.commit()
        raise problem(provider, failure)
    row.refused = False
    await db.commit()
    await end_rests(user_id, provider_id, row.chosen)
    return row


async def get_provider(db: AsyncSession, user_id: uuid.UUID, provider_id: str) -> AiProvider:
    row = await db.scalar(
        select(AiProvider)
        .where(AiProvider.user_id == user_id, AiProvider.provider == provider_id)
        .execution_options(populate_existing=True)
    )
    if row is None or row.provider not in PROVIDERS:
        raise not_found("This AI provider")
    return row


async def list_connected(db: AsyncSession, user_id: uuid.UUID) -> list[AiProvider]:
    rows = await db.scalars(
        select(AiProvider).where(AiProvider.user_id == user_id).order_by(AiProvider.position, AiProvider.created_at)
    )
    return [row for row in rows if row.provider in PROVIDERS]


def choose_models(row: AiProvider, chosen: list[str]) -> None:
    known = {model["id"] for model in row.models}
    if not set(chosen) <= known:
        raise AppError(422, "unknown_model", "Choose models from the list.", fields={"models": "Choose from the list."})
    row.chosen = list(dict.fromkeys(chosen))


async def reorder(db: AsyncSession, user_id: uuid.UUID, order: list[str]) -> None:
    for row in await list_connected(db, user_id):
        # One that was connected in another tab goes last.
        row.position = order.index(row.provider) if row.provider in order else len(order)
    await db.commit()


async def to_out(row: AiProvider) -> AiProviderOut:
    models = {item["id"]: Model(**item) for item in row.models}

    def out(model: Model, missing: bool = False) -> AiModelOut:
        return AiModelOut(id=model.id, name=model.name, free=model.free, images=model.images, missing=missing)

    gone = [Model(id=name, name=name.rsplit("/", 1)[-1], free=False, images=False) for name in row.chosen]
    return AiProviderOut(
        provider=row.provider,
        key_hint=row.key_hint,
        enabled=row.enabled,
        refused=row.refused,
        resting_seconds=await rest_left(row.user_id, row.provider),
        chosen=[out(models.get(item.id, item), missing=item.id not in models) for item in gone],
        models=[out(model) for model in models.values()],
    )
