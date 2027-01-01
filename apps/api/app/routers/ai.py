import uuid
from datetime import UTC, datetime

from fastapi import APIRouter
from sqlalchemy import select

from app.core.errors import not_found
from app.core.rate_limit import enforce_limit
from app.deps import CurrentUser, Db
from app.models import Preview
from app.schemas import (
    AiCatalogItem,
    AiChange,
    AiConnect,
    AiOrder,
    AiOverview,
    AiProviderOut,
    RewriteOut,
    RewriteRequest,
    ScriptOut,
    ScriptRequest,
)
from app.services.ai import providers as service
from app.services.ai.registry import PROVIDERS
from app.services.ai.run import run
from app.services.ai.scripts import collect_script_facts, script_task
from app.services.ai.writing import collect_facts, rewrite_task
from app.services.jobs import enqueue
from app.services.leads import get_lead
from app.worker.tasks import refresh_ai_models

router = APIRouter(tags=["ai"])

_CATALOG = [
    AiCatalogItem(
        id=item.id,
        name=item.name,
        about=item.about,
        keys_url=item.keys_url,
        has_free=item.has_free,
        keeps_prompts=item.keeps_prompts,
    )
    for item in PROVIDERS.values()
]


async def _limit_tests(user_id: uuid.UUID) -> None:
    await enforce_limit("ai-test", str(user_id), limit=10, window_seconds=3600)


@router.get("/ai/providers")
async def list_providers(user: CurrentUser, db: Db) -> AiOverview:
    rows = await service.list_connected(db, user.id)
    for row in rows:
        if row.enabled and not row.refused and row.checked_at < datetime.now(UTC) - service.STALE_AFTER:
            await enqueue(refresh_ai_models, str(user.id), row.provider)
    return AiOverview(catalog=_CATALOG, connected=[await service.to_out(row) for row in rows])


@router.post("/ai/providers")
async def connect_provider(data: AiConnect, user: CurrentUser, db: Db) -> AiProviderOut:
    if data.provider not in PROVIDERS:
        raise not_found("This AI provider")
    await _limit_tests(user.id)
    return await service.to_out(await service.connect(db, user.id, PROVIDERS[data.provider], data.key))


@router.put("/ai/providers/order", status_code=204)
async def reorder_providers(data: AiOrder, user: CurrentUser, db: Db) -> None:
    await service.reorder(db, user.id, data.providers)


@router.patch("/ai/providers/{provider}")
async def change_provider(provider: str, data: AiChange, user: CurrentUser, db: Db) -> AiProviderOut:
    row = await service.get_provider(db, user.id, provider)
    if data.enabled is not None:
        row.enabled = data.enabled
    if data.models is not None:
        service.choose_models(row, data.models)
    await db.commit()
    return await service.to_out(row)


@router.post("/ai/providers/{provider}/test")
async def test_provider(provider: str, user: CurrentUser, db: Db) -> AiProviderOut:
    await _limit_tests(user.id)
    return await service.to_out(await service.recheck(db, user.id, provider))


@router.delete("/ai/providers/{provider}", status_code=204)
async def remove_provider(provider: str, user: CurrentUser, db: Db) -> None:
    await db.delete(await service.get_provider(db, user.id, provider))
    await db.commit()


@router.post("/leads/{lead_id}/rewrite")
async def rewrite_copy(lead_id: uuid.UUID, data: RewriteRequest, user: CurrentUser, db: Db) -> RewriteOut:
    await enforce_limit("ai-write", str(user.id), limit=60, window_seconds=3600)
    lead = await get_lead(db, user.id, lead_id)
    answer = await run(db, user.id, rewrite_task(collect_facts(lead, data)))
    return RewriteOut(**answer.value.model_dump(), provider=PROVIDERS[answer.provider].name, model=answer.model)


@router.post("/leads/{lead_id}/script")
async def write_script(lead_id: uuid.UUID, data: ScriptRequest, user: CurrentUser, db: Db) -> ScriptOut:
    """Write what to say next to this business. The person says or sends it themselves."""
    lead = await get_lead(db, user.id, lead_id)
    await enforce_limit("ai-write", str(user.id), limit=60, window_seconds=3600)
    has_preview = await db.scalar(select(Preview.id).where(Preview.lead_id == lead.id, Preview.is_published))
    facts = collect_script_facts(user, lead, has_preview is not None)
    answer = await run(db, user.id, script_task(facts, data.way, data.situation))
    return ScriptOut(**answer.value.model_dump(), provider=PROVIDERS[answer.provider].name, model=answer.model)
