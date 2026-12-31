import uuid
from typing import Annotated

from fastapi import APIRouter, Query
from sqlalchemy import func, select

from app.core.errors import AppError
from app.core.rate_limit import enforce_limit
from app.deps import CurrentUser, Db
from app.models import Lead, LeadStatus, Niche, Photo, Pitch, PitchKind, Preview
from app.schemas import (
    ImportRequest,
    ImportResult,
    LeadCreate,
    LeadOut,
    LeadPage,
    LeadUpdate,
    PitchCreate,
    PitchDraft,
)
from app.services import leads as service
from app.services.jobs import enqueue
from app.services.pitch import missing_checks, write_pitch
from app.services.previews import preview_url
from app.worker.tasks import delete_photo_files

router = APIRouter(prefix="/leads", tags=["leads"])


@router.get("")
async def list_leads(
    user: CurrentUser,
    db: Db,
    q: Annotated[str, Query(max_length=80)] = "",
    status: LeadStatus | None = None,
    niche: Niche | None = None,
    area: Annotated[str, Query(max_length=60)] = "",
    page: Annotated[int, Query(ge=1, le=10_000)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 25,
) -> LeadPage:
    filters = [Lead.user_id == user.id]
    # Archived leads stay out of the way until they are asked for.
    filters.append(Lead.status == status if status else Lead.status != LeadStatus.ARCHIVED)
    if q.strip():
        filters.append(Lead.business_name.icontains(q.strip(), autoescape=True))
    if niche:
        filters.append(Lead.niche == niche)
    if area:
        filters.append(Lead.area == area)

    total = await db.scalar(select(func.count()).select_from(Lead).where(*filters)) or 0
    rows = await db.scalars(
        select(Lead)
        .where(*filters)
        .order_by(Lead.created_at.desc(), Lead.id)
        .limit(page_size)
        .offset((page - 1) * page_size)
    )
    areas = await db.scalars(select(Lead.area).where(Lead.user_id == user.id).distinct().order_by(Lead.area))
    return LeadPage(
        items=[LeadOut.model_validate(row) for row in rows],
        total=total,
        page=page,
        page_size=page_size,
        areas=list(areas),
        status_counts=await service.count_by_status(db, user.id),
    )


@router.post("", status_code=201)
async def create_lead(data: LeadCreate, user: CurrentUser, db: Db) -> LeadOut:
    return LeadOut.model_validate(await service.create_lead(db, user.id, data))


@router.post("/import")
async def import_leads(data: ImportRequest, user: CurrentUser, db: Db) -> ImportResult:
    """Check rows, and save them only when every row is good and dry_run is off."""
    await enforce_limit("import", str(user.id), limit=60, window_seconds=3600)
    rows = await service.check_import(db, user.id, data.rows)
    if data.dry_run:
        return ImportResult(rows=rows, imported=0)
    good = [row.lead for row in rows if row.lead and not row.errors]
    if len(good) != len(rows):
        raise AppError(409, "rows_need_fixes", "Some rows still need a fix. Check the file again.")
    return ImportResult(rows=rows, imported=await service.import_leads(db, user.id, good))


@router.get("/{lead_id}")
async def read_lead(lead_id: uuid.UUID, user: CurrentUser, db: Db) -> LeadOut:
    return LeadOut.model_validate(await service.get_lead(db, user.id, lead_id))


@router.patch("/{lead_id}")
async def update_lead(lead_id: uuid.UUID, data: LeadUpdate, user: CurrentUser, db: Db) -> LeadOut:
    return LeadOut.model_validate(await service.update_lead(db, user.id, lead_id, data))


@router.delete("/{lead_id}", status_code=204)
async def delete_lead(lead_id: uuid.UUID, user: CurrentUser, db: Db) -> None:
    lead = await service.get_lead(db, user.id, lead_id, lock=True)
    photo_ids = [str(photo_id) for photo_id in await db.scalars(select(Photo.id).where(Photo.lead_id == lead.id))]
    await db.delete(lead)
    await db.commit()
    if photo_ids:
        await enqueue(delete_photo_files, photo_ids)


@router.get("/{lead_id}/pitch")
async def draft_pitch(lead_id: uuid.UUID, user: CurrentUser, db: Db, kind: PitchKind = PitchKind.FIRST) -> PitchDraft:
    lead = await service.get_lead(db, user.id, lead_id)
    slug = await db.scalar(select(Preview.slug).where(Preview.lead_id == lead.id, Preview.is_published))
    url = preview_url(slug) if slug else None
    return PitchDraft(
        message=write_pitch(user, lead, kind, url) if url else "",
        phone=lead.phone,
        preview_url=url,
        missing_checks=missing_checks(lead),
    )


@router.post("/{lead_id}/pitches", status_code=201)
async def record_pitch(lead_id: uuid.UUID, data: PitchCreate, user: CurrentUser, db: Db) -> LeadOut:
    """Record that the person opened WhatsApp with this pitch. FirstLook never sends it."""
    lead = await service.get_lead(db, user.id, lead_id, lock=True)
    published = await db.scalar(select(Preview.id).where(Preview.lead_id == lead.id, Preview.is_published))
    if published is None:
        raise AppError(409, "no_preview", "Publish a preview before you pitch.")
    db.add(Pitch(lead_id=lead.id, user_id=user.id, kind=data.kind.value, previous_status=lead.status))
    lead.last_pitched_at = await db.scalar(select(func.now()))
    if lead.status in {LeadStatus.NEW, LeadStatus.DEMO_READY}:
        lead.status = LeadStatus.PITCHED.value
    await db.commit()
    return LeadOut.model_validate(lead)


@router.delete("/{lead_id}/pitches/latest")
async def undo_pitch(lead_id: uuid.UUID, user: CurrentUser, db: Db) -> LeadOut:
    lead = await service.get_lead(db, user.id, lead_id, lock=True)
    newest = select(Pitch).where(Pitch.lead_id == lead.id).order_by(Pitch.created_at.desc(), Pitch.id)
    latest = await db.scalar(newest.limit(1))
    if latest is None:
        raise AppError(409, "nothing_to_undo", "There is no pitch to undo.")
    await db.delete(latest)
    await db.flush()
    lead.last_pitched_at = await db.scalar(select(func.max(Pitch.created_at)).where(Pitch.lead_id == lead.id))
    if lead.status == LeadStatus.PITCHED:
        lead.status = latest.previous_status
    await db.commit()
    return LeadOut.model_validate(lead)
