import uuid

from fastapi import APIRouter
from sqlalchemy import select

from app.deps import CurrentUser, Db
from app.models import Lead, Preview
from app.schemas import PreviewContent, PreviewOut, PreviewSave, PreviewSummary
from app.services import previews as service

router = APIRouter(tags=["previews"])


@router.get("/previews")
async def list_previews(user: CurrentUser, db: Db) -> list[PreviewSummary]:
    rows = await db.execute(
        select(Preview, Lead)
        .join(Lead, Lead.id == Preview.lead_id)
        .where(Preview.user_id == user.id)
        .order_by(Preview.updated_at.desc())
        .limit(500)
    )
    summaries = []
    for preview, lead in rows:
        content = PreviewContent.model_validate(preview.content)
        summaries.append(
            PreviewSummary(
                lead_id=lead.id,
                business_name=lead.business_name,
                area=lead.area,
                lead_status=lead.status,
                slug=preview.slug,
                url=service.preview_url(preview.slug),
                is_concept=preview.is_concept,
                is_published=preview.is_published,
                has_unpublished_changes=service.has_unpublished_changes(preview),
                cover_photo_id=content.photo_ids[0] if content.photo_ids else None,
                accent=content.accent,
            )
        )
    return summaries


@router.get("/leads/{lead_id}/preview")
async def read_preview(lead_id: uuid.UUID, user: CurrentUser, db: Db) -> PreviewOut:
    return service.to_out(await service.get_preview(db, user.id, lead_id))


@router.post("/leads/{lead_id}/preview")
async def start_preview(lead_id: uuid.UUID, user: CurrentUser, db: Db) -> PreviewOut:
    return service.to_out(await service.start_preview(db, user.id, lead_id))


@router.put("/leads/{lead_id}/preview")
async def save_draft(lead_id: uuid.UUID, data: PreviewSave, user: CurrentUser, db: Db) -> PreviewOut:
    return service.to_out(await service.save_draft(db, user.id, lead_id, data))


@router.post("/leads/{lead_id}/preview/publish")
async def publish(lead_id: uuid.UUID, user: CurrentUser, db: Db) -> PreviewOut:
    return service.to_out(await service.publish(db, user.id, lead_id))


@router.post("/leads/{lead_id}/preview/unpublish")
async def unpublish(lead_id: uuid.UUID, user: CurrentUser, db: Db) -> PreviewOut:
    return service.to_out(await service.unpublish(db, user.id, lead_id))


@router.post("/leads/{lead_id}/preview/live")
async def mark_live(lead_id: uuid.UUID, user: CurrentUser, db: Db) -> PreviewOut:
    return service.to_out(await service.hand_over(db, user.id, lead_id, handed_over=True))


@router.post("/leads/{lead_id}/preview/concept")
async def return_to_concept(lead_id: uuid.UUID, user: CurrentUser, db: Db) -> PreviewOut:
    return service.to_out(await service.hand_over(db, user.id, lead_id, handed_over=False))
