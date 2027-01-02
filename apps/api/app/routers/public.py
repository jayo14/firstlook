from datetime import UTC, datetime, timedelta
from typing import Annotated

from fastapi import APIRouter, Path, Request
from sqlalchemy import func, literal_column, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.db import scope_to_public_slug, scope_to_user
from app.core.errors import not_found
from app.core.rate_limit import enforce_limit
from app.core.security import client_ip
from app.deps import Db
from app.models import (
    EventKind,
    Lead,
    LeadStatus,
    Opportunity,
    Photo,
    PhotoStatus,
    Preview,
    PreviewView,
    User,
    WebsiteStatus,
)
from app.schemas import Maker, PhotoOut, PreviewContent, PublicPreview, ViewReport
from app.services.auth import find_session_user
from app.services.events import advance, log

router = APIRouter(prefix="/public", tags=["public"])


Slug = Annotated[str, Path(pattern=r"^[a-z0-9-]{1,80}$")]

# Opening the page again within this time is the same visit, so it makes one notice.
_SAME_VISIT = timedelta(minutes=30)


async def _find_published(db: AsyncSession, slug: str) -> Preview:
    """Find a published page, then limit the session to its owner's rows."""
    await scope_to_public_slug(db, slug)
    preview = await db.scalar(select(Preview).where(Preview.slug == slug, Preview.is_published))
    if preview is None or preview.published_content is None:
        raise not_found("This page")
    await scope_to_user(db, preview.user_id)
    return preview


@router.get("/previews/{slug}")
async def read_public_preview(slug: Slug, request: Request, db: Db) -> PublicPreview:
    await enforce_limit("public-preview", client_ip(request), limit=240, window_seconds=60)
    preview = await _find_published(db, slug)
    assert preview.published_content is not None  # noqa: S101 - _find_published checked it
    lead = await db.get_one(Lead, preview.lead_id)
    maker = await db.get_one(User, preview.user_id)
    content = PreviewContent.model_validate(preview.published_content["content"])
    photos = {
        photo.id: photo
        for photo in await db.scalars(
            select(Photo).where(Photo.id.in_(content.photo_ids), Photo.status == PhotoStatus.READY)
        )
    }
    return PublicPreview(
        slug=preview.slug,
        template_key=preview.published_content["template_key"],
        business_name=lead.business_name,
        area=lead.area,
        phone=lead.phone,
        email=lead.email,
        instagram_handle=lead.instagram_handle,
        is_concept=preview.is_concept,
        opportunity=Opportunity(lead.opportunity),
        website_status=WebsiteStatus(lead.website_status),
        # Once the site belongs to the client, the person who made it is no longer shown.
        maker=Maker(
            name=maker.brand_name or maker.display_name,
            whatsapp_number=maker.whatsapp_number,
            email=maker.contact_email,
            logo_id=maker.logo_id,
        )
        if preview.is_concept
        else None,
        content=content,
        photos=[PhotoOut.model_validate(photos[item]) for item in content.photo_ids if item in photos],
    )


@router.post("/previews/{slug}/views", status_code=204)
async def report_view(slug: Slug, data: ViewReport, request: Request, db: Db) -> None:
    """Count one opening of a page, and how long it stayed open. The visitor is not identified."""
    await enforce_limit("view", client_ip(request), limit=120, window_seconds=600)
    await enforce_limit("view-page", slug, limit=600, window_seconds=3600)
    preview = await _find_published(db, slug)
    token = request.cookies.get(get_settings().session_cookie)
    viewer = await find_session_user(db, token) if token else None
    if viewer is not None and viewer.id == preview.user_id:
        return

    lead = await db.scalar(select(Lead).where(Lead.id == preview.lead_id).with_for_update())
    if lead is None:
        return
    previous = await db.scalar(
        select(func.max(PreviewView.opened_at)).where(PreviewView.lead_id == lead.id, PreviewView.id != data.id)
    )
    is_new = await db.scalar(
        insert(PreviewView)
        .values(id=data.id, lead_id=lead.id, user_id=lead.user_id, seconds=data.seconds)
        .on_conflict_do_update(
            index_elements=[PreviewView.lead_id, PreviewView.id],
            set_={"seconds": func.greatest(PreviewView.seconds, data.seconds)},
        )
        # xmax is zero only on a row this statement inserted.
        .returning(literal_column("xmax = 0"))
    )
    # Someone may check the page just before the message goes out. That must not hide the business opening it.
    since = max(datetime.now(UTC) - _SAME_VISIT, lead.last_pitched_at or datetime.min.replace(tzinfo=UTC))
    if is_new and (previous is None or previous < since):
        log(db, lead, EventKind.PREVIEW_VIEWED)
        if lead.status == LeadStatus.CONTACTED:
            advance(db, lead, LeadStatus.PREVIEW_VIEWED)
    await db.commit()
