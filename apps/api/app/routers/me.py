import uuid
from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, File, UploadFile
from sqlalchemy import Select, func, select
from starlette.concurrency import run_in_threadpool

from app.core.errors import AppError
from app.core.rate_limit import enforce_limit
from app.deps import CurrentUser, Db
from app.models import EventKind, Lead, LeadEvent, LeadStatus, Pitch, PreviewView
from app.schemas import (
    DashboardOut,
    FollowUpItem,
    FollowUpsOut,
    LeadEventOut,
    LeadOut,
    NoticesOut,
    ProfileOut,
    ProfileUpdate,
)
from app.services.contacts import clean_phone
from app.services.images import BadImageError, logo_key, render_logo
from app.services.leads import count_by_status
from app.services.money import totals
from app.services.storage import get_storage

router = APIRouter(tags=["account"])

_LIST_LIMIT = 5
_MAX_LOGO_BYTES = 2 * 1024 * 1024


@router.get("/me")
async def read_profile(user: CurrentUser) -> ProfileOut:
    return ProfileOut.model_validate(user)


@router.patch("/me")
async def update_profile(data: ProfileUpdate, user: CurrentUser, db: Db) -> ProfileOut:
    changes = data.model_dump(exclude_unset=True, mode="json")
    if "whatsapp_number" in changes:
        country = changes.get("country", user.country)
        changes["whatsapp_number"] = clean_phone(data.whatsapp_number, country, "whatsapp_number")
    for name, value in changes.items():
        setattr(user, name, value)
    await db.commit()
    return ProfileOut.model_validate(user)


@router.post("/me/onboarded")
async def finish_onboarding(user: CurrentUser, db: Db) -> ProfileOut:
    if not user.display_name:
        raise AppError(409, "no_name", "Enter your name first. It signs your messages.")
    user.onboarded_at = user.onboarded_at or datetime.now(UTC)
    await db.commit()
    return ProfileOut.model_validate(user)


@router.post("/me/logo")
async def upload_logo(user: CurrentUser, db: Db, file: Annotated[UploadFile, File()]) -> ProfileOut:
    await enforce_limit("logo", str(user.id), limit=20, window_seconds=3600)
    data = await file.read(_MAX_LOGO_BYTES + 1)
    if len(data) > _MAX_LOGO_BYTES:
        raise AppError(413, "too_large", "Use a logo under 2 MB.")
    try:
        logo = await run_in_threadpool(render_logo, data)
    except BadImageError as exc:
        raise AppError(422, "bad_image", str(exc)) from exc
    previous, logo_id = user.logo_id, uuid.uuid4()
    await run_in_threadpool(get_storage().put, logo_key(logo_id), logo, "image/png")
    user.logo_id = logo_id
    await db.commit()
    if previous:
        await run_in_threadpool(get_storage().delete, logo_key(previous))
    return ProfileOut.model_validate(user)


@router.delete("/me/logo")
async def remove_logo(user: CurrentUser, db: Db) -> ProfileOut:
    previous, user.logo_id = user.logo_id, None
    await db.commit()
    if previous:
        await run_in_threadpool(get_storage().delete, logo_key(previous))
    return ProfileOut.model_validate(user)


def _recent_events(user_id: uuid.UUID) -> Select[LeadEvent, str]:
    return (
        select(LeadEvent, Lead.business_name)
        .join(Lead, Lead.id == LeadEvent.lead_id)
        .where(LeadEvent.user_id == user_id)
        .order_by(LeadEvent.created_at.desc())
    )


def _event_out(event: LeadEvent, business_name: str) -> LeadEventOut:
    return LeadEventOut(
        id=event.id,
        kind=EventKind(event.kind),
        detail=event.detail,
        created_at=event.created_at,
        lead_id=event.lead_id,
        business_name=business_name,
    )


@router.get("/dashboard")
async def read_dashboard(user: CurrentUser, db: Db) -> DashboardOut:
    now = datetime.now(UTC)
    own = select(Lead).where(Lead.user_id == user.id).limit(_LIST_LIMIT)

    async def read(query: Select[Lead]) -> list[LeadOut]:
        return [LeadOut.model_validate(lead) for lead in await db.scalars(query)]

    contacted = select(func.count()).where(
        Lead.user_id == user.id,
        select(Pitch.id).where(Pitch.lead_id == Lead.id).exists()
        | select(LeadEvent.id).where(LeadEvent.lead_id == Lead.id, LeadEvent.kind == EventKind.CALLED).exists(),
    )
    won = contacted.where(Lead.status.in_([LeadStatus.DEPOSIT_PAID, LeadStatus.COMPLETED]))
    due = select(func.count()).where(Lead.user_id == user.id, Lead.follow_up_at <= now)
    recent = await db.execute(_recent_events(user.id).limit(8))
    return DashboardOut(
        status_counts=await count_by_status(db, user.id),
        money=await totals(db, user),
        contacted=await db.scalar(contacted) or 0,
        won=await db.scalar(won) or 0,
        follow_ups_due=await db.scalar(due) or 0,
        ready=await read(own.where(Lead.status == LeadStatus.PREVIEW_READY).order_by(Lead.created_at)),
        replies=await read(own.where(Lead.status == LeadStatus.REPLIED).order_by(Lead.last_pitched_at)),
        # Upcoming calls first, then missed ones, then those without a time.
        calls=await read(
            own.where(Lead.status == LeadStatus.CALL_BOOKED).order_by((Lead.call_at < now).nulls_last(), Lead.call_at)
        ),
        to_call=await read(
            own.where(
                Lead.status.in_([LeadStatus.FOUND, LeadStatus.PREVIEW_READY]),
                Lead.phone.is_not(None),
                Lead.found_website.is_(None),
            ).order_by(Lead.reviews.desc().nulls_last(), Lead.created_at)
        ),
        recent=[_event_out(event, name) for event, name in recent],
    )


@router.get("/follow-ups")
async def read_follow_ups(user: CurrentUser, db: Db) -> FollowUpsOut:
    now = datetime.now(UTC)
    views = (
        select(PreviewView.lead_id, func.count().label("total"), func.max(PreviewView.opened_at).label("latest"))
        .where(PreviewView.user_id == user.id)
        .group_by(PreviewView.lead_id)
        .subquery()
    )
    rows = await db.execute(
        select(Lead, func.coalesce(views.c.total, 0), views.c.latest)
        .outerjoin(views, views.c.lead_id == Lead.id)
        .where(Lead.user_id == user.id, Lead.follow_up_at.is_not(None))
        .order_by(Lead.follow_up_at)
        .limit(200)
    )
    due: list[FollowUpItem] = []
    upcoming: list[FollowUpItem] = []
    for lead, total, latest in rows:
        item = FollowUpItem(lead=LeadOut.model_validate(lead), views=total, last_viewed_at=latest)
        is_due = lead.follow_up_at is not None and lead.follow_up_at <= now
        (due if is_due else upcoming).append(item)
    return FollowUpsOut(due=due, upcoming=upcoming)


@router.get("/notices")
async def read_notices(user: CurrentUser, db: Db) -> NoticesOut:
    """Openings of the person's preview pages, newest first."""
    rows = await db.execute(_recent_events(user.id).where(LeadEvent.kind == EventKind.PREVIEW_VIEWED).limit(20))
    items = [_event_out(event, name) for event, name in rows]
    return NoticesOut(unread=sum(item.created_at > user.notices_seen_at for item in items), items=items)


@router.post("/notices/seen", status_code=204)
async def mark_notices_seen(user: CurrentUser, db: Db) -> None:
    user.notices_seen_at = datetime.now(UTC)
    await db.commit()
