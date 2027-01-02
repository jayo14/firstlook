import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy import delete, func, select

from app.core.errors import AppError
from app.core.rate_limit import enforce_limit
from app.deps import CurrentUser, Db
from app.models import (
    CallOutcome,
    Channel,
    EventKind,
    Lead,
    LeadEvent,
    LeadStatus,
    Photo,
    Pitch,
    PitchKind,
    Preview,
)
from app.schemas import (
    CallCreate,
    EventOut,
    FollowUpChange,
    ImportRequest,
    ImportResult,
    LeadCreate,
    LeadOut,
    LeadPage,
    LeadUpdate,
    ListedLead,
    PitchCreate,
    PitchDraft,
    PreviewContent,
)
from app.services import leads as service
from app.services.call_list import write_call_list
from app.services.events import advance, log, schedule_after_message, schedule_after_missed_call
from app.services.finder.verify import verify_lead
from app.services.jobs import enqueue
from app.services.lead_filters import LeadFilters
from app.services.next_step import most_urgent_first, next_step
from app.services.pitch import missing_checks, write_message
from app.services.previews import preview_url
from app.worker.tasks import delete_photo_files

router = APIRouter(prefix="/leads", tags=["leads"])


Filters = Annotated[LeadFilters, Depends()]


@router.get("")
async def list_leads(
    user: CurrentUser,
    db: Db,
    chosen: Filters,
    page: Annotated[int, Query(ge=1, le=10_000)] = 1,
    page_size: Annotated[int, Query(ge=1, le=300)] = 25,
) -> LeadPage:
    filters = chosen.conditions(user)
    total = await db.scalar(select(func.count()).select_from(Lead).where(*filters)) or 0
    rows = await db.execute(
        select(Lead, next_step())
        .where(*filters)
        .order_by(*most_urgent_first())
        .limit(page_size)
        .offset((page - 1) * page_size)
    )
    areas = await db.scalars(select(Lead.area).where(Lead.user_id == user.id).distinct().order_by(Lead.area))
    return LeadPage(
        items=[ListedLead(**LeadOut.model_validate(lead).model_dump(), next_step=step) for lead, step in rows],
        total=total,
        page=page,
        page_size=page_size,
        areas=list(areas),
        status_counts=await service.count_by_status(db, user.id),
    )


@router.get("/export")
async def export_call_list(user: CurrentUser, db: Db, chosen: Filters) -> Response:
    """The same leads as the list, as a file for a call session."""
    await enforce_limit("export", str(user.id), limit=60, window_seconds=3600)
    return Response(
        await write_call_list(db, user, chosen.conditions(user)),
        media_type="text/csv; charset=utf-8",
        headers={
            "Content-Disposition": 'attachment; filename="firstlook-call-list.csv"',
            "Cache-Control": "no-store",
        },
    )


@router.post("/{lead_id}/website")
async def look_for_website(lead_id: uuid.UUID, user: CurrentUser, db: Db) -> LeadOut:
    """Look for a working website of this business, wherever the lead came from."""
    await enforce_limit("lead-website", str(user.id), limit=120, window_seconds=3600)
    return LeadOut.model_validate(await verify_lead(db, user, lead_id))


@router.post("", status_code=201)
async def create_lead(data: LeadCreate, user: CurrentUser, db: Db) -> LeadOut:
    return LeadOut.model_validate(await service.create_lead(db, user, data))


@router.post("/import")
async def import_leads(data: ImportRequest, user: CurrentUser, db: Db) -> ImportResult:
    """Check rows, and save them only when every row is good and dry_run is off."""
    await enforce_limit("import", str(user.id), limit=60, window_seconds=3600)
    rows = await service.check_import(db, user, data.rows)
    if data.dry_run:
        return ImportResult(rows=rows, imported=0)
    good = [row.lead for row in rows if row.lead and not row.errors]
    if len(good) != len(rows):
        raise AppError(409, "rows_need_fixes", "Some rows still need a fix. Check the file again.")
    return ImportResult(rows=rows, imported=await service.import_leads(db, user, good))


@router.get("/{lead_id}")
async def read_lead(lead_id: uuid.UUID, user: CurrentUser, db: Db) -> LeadOut:
    return LeadOut.model_validate(await service.get_lead(db, user.id, lead_id))


@router.patch("/{lead_id}")
async def update_lead(lead_id: uuid.UUID, data: LeadUpdate, user: CurrentUser, db: Db) -> LeadOut:
    return LeadOut.model_validate(await service.update_lead(db, user, lead_id, data))


@router.delete("/{lead_id}", status_code=204)
async def delete_lead(lead_id: uuid.UUID, user: CurrentUser, db: Db) -> None:
    lead = await service.get_lead(db, user.id, lead_id, lock=True)
    photo_ids = [str(photo_id) for photo_id in await db.scalars(select(Photo.id).where(Photo.lead_id == lead.id))]
    await db.delete(lead)
    await db.commit()
    if photo_ids:
        await enqueue(delete_photo_files, photo_ids)


@router.get("/{lead_id}/events")
async def read_events(lead_id: uuid.UUID, user: CurrentUser, db: Db) -> list[EventOut]:
    lead = await service.get_lead(db, user.id, lead_id)
    rows = await db.scalars(
        select(LeadEvent).where(LeadEvent.lead_id == lead.id).order_by(LeadEvent.created_at.desc()).limit(100)
    )
    return [EventOut.model_validate(row) for row in rows]


@router.get("/{lead_id}/pitch")
async def draft_pitch(
    lead_id: uuid.UUID,
    user: CurrentUser,
    db: Db,
    kind: PitchKind = PitchKind.FIRST,
    channel: Channel = Channel.WHATSAPP,
) -> PitchDraft:
    lead = await service.get_lead(db, user.id, lead_id)
    preview = await db.scalar(select(Preview).where(Preview.lead_id == lead.id, Preview.is_published))
    url, audit = None, None
    if preview is not None and preview.published_content is not None:
        audit = PreviewContent.model_validate(preview.published_content["content"]).audit
        # A follow-up may only speak of a preview that was sent.
        was_sent = select(Pitch.id).where(Pitch.lead_id == lead.id, Pitch.kind == PitchKind.FIRST).limit(1)
        if kind is PitchKind.FIRST or (kind is PitchKind.FOLLOW_UP and await db.scalar(was_sent)):
            url = preview_url(preview.slug)
    missing = missing_checks(lead, kind)
    if kind is PitchKind.FIRST and url is None:
        return PitchDraft(subject="", message="", preview_url=None, missing_checks=missing)
    message = write_message(user, lead, kind, channel, url, audit)
    return PitchDraft(subject=message.subject, message=message.body, preview_url=url, missing_checks=missing)


@router.post("/{lead_id}/pitches", status_code=201)
async def record_pitch(lead_id: uuid.UUID, data: PitchCreate, user: CurrentUser, db: Db) -> LeadOut:
    """Record that the person opened a chat or an email with this message. FirstLook never sends it."""
    lead = await service.get_lead(db, user.id, lead_id, lock=True)
    published = await db.scalar(select(Preview.id).where(Preview.lead_id == lead.id, Preview.is_published))
    if published is None and data.kind is PitchKind.FIRST:
        raise AppError(409, "no_preview", "Publish a preview before you send it.")
    is_first = data.kind is not PitchKind.FOLLOW_UP
    db.add(
        Pitch(
            lead_id=lead.id,
            user_id=user.id,
            kind=data.kind.value,
            channel=data.channel.value,
            previous_status=lead.status,
            previous_step=lead.follow_up_step,
            previous_follow_up_at=lead.follow_up_at,
        )
    )
    log(db, lead, EventKind.CONTACTED if is_first else EventKind.FOLLOWED_UP, channel=data.channel.value)
    advance(db, lead, LeadStatus.CONTACTED)
    schedule_after_message(lead, is_first=is_first)
    lead.last_pitched_at = await db.scalar(select(func.now()))
    await db.commit()
    return LeadOut.model_validate(lead)


@router.post("/{lead_id}/calls", status_code=201)
async def record_call(lead_id: uuid.UUID, data: CallCreate, user: CurrentUser, db: Db) -> LeadOut:
    """Record how a call went, and plan what comes next. The person made the call themselves."""
    lead = await service.get_lead(db, user.id, lead_id, lock=True)
    log(db, lead, EventKind.CALLED, outcome=data.outcome.value)
    lead.call_outcome = data.outcome.value
    match data.outcome:
        case CallOutcome.NO_ANSWER:
            advance(db, lead, LeadStatus.CONTACTED)
            schedule_after_missed_call(lead)
        case CallOutcome.INTERESTED:
            advance(db, lead, LeadStatus.REPLIED)
        case CallOutcome.CALL_BACK:
            advance(db, lead, LeadStatus.CALL_BOOKED)
            lead.call_at = data.call_at
        case CallOutcome.NOT_INTERESTED:
            await service.change_status(db, lead, LeadStatus.ARCHIVED)
    await db.commit()
    return LeadOut.model_validate(lead)


@router.delete("/{lead_id}/pitches/latest")
async def undo_pitch(lead_id: uuid.UUID, user: CurrentUser, db: Db) -> LeadOut:
    lead = await service.get_lead(db, user.id, lead_id, lock=True)
    newest = select(Pitch).where(Pitch.lead_id == lead.id).order_by(Pitch.created_at.desc(), Pitch.id)
    latest = await db.scalar(newest.limit(1))
    if latest is None:
        raise AppError(409, "nothing_to_undo", "There is no message to undo.")
    # Everything recorded in the same moment as the message goes with it.
    await db.execute(delete(LeadEvent).where(LeadEvent.lead_id == lead.id, LeadEvent.created_at == latest.created_at))
    await db.delete(latest)
    await db.flush()
    lead.last_pitched_at = await db.scalar(select(func.max(Pitch.created_at)).where(Pitch.lead_id == lead.id))
    lead.follow_up_step, lead.follow_up_at = latest.previous_step, latest.previous_follow_up_at
    if lead.status == LeadStatus.CONTACTED:
        lead.status = latest.previous_status
    await db.commit()
    return LeadOut.model_validate(lead)


@router.put("/{lead_id}/follow-up")
async def change_follow_up(lead_id: uuid.UUID, data: FollowUpChange, user: CurrentUser, db: Db) -> LeadOut:
    lead = await service.get_lead(db, user.id, lead_id, lock=True)
    if data.at is not None and lead.follow_up_step == 0:
        lead.follow_up_step = 1
    lead.follow_up_at = data.at
    await db.commit()
    return LeadOut.model_validate(lead)
