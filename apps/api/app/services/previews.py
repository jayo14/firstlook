import re
import secrets
import unicodedata
import uuid
from urllib.parse import quote_plus

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.errors import AppError, not_found
from app.models import EventKind, Lead, LeadStatus, Niche, Photo, PhotoStatus, Place, Preview, Sector
from app.schemas import PreviewContent, PreviewOut, PreviewSave, PreviewService
from app.services.events import advance, is_paid, log
from app.services.leads import get_lead
from app.services.sectors import SECTORS

_SLUG_ATTEMPTS = 5


def preview_url(slug: str) -> str:
    return f"{get_settings().web_origin}/p/{slug}"


def make_slug(name: str, area: str) -> str:
    plain = unicodedata.normalize("NFKD", f"{name} {area}").encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", plain).strip("-")[:60].strip("-") or "preview"


def map_search(name: str, address: str) -> str:
    return f"https://www.google.com/maps/search/?api=1&query={quote_plus(f'{name}, {address}')}"


def starter_content(lead: Lead, address: str = "") -> PreviewContent:
    """First words for a new preview. They only repeat what the lead and its public listing already say."""
    content = _sector_content(lead, Sector(lead.sector)) if lead.sector else _general_content(lead)
    if address:
        content.address, content.map_url = address, map_search(lead.business_name, address)[:500]
    return content


def _sector_content(lead: Lead, sector: Sector) -> PreviewContent:
    info, name, area = SECTORS[sector], lead.business_name, lead.area
    return PreviewContent(
        sector=sector,
        accent=info.accent,
        headline=info.headline.format(area=area)[:90],
        subheadline=info.line,
        about=f"{name} is {info.noun} in {area}. Send a message and say what you need.",
        services=[PreviewService(name=example, is_sample=True) for example in info.examples],
        whatsapp_message=f"Hello {name}. {info.message}",
    )


def _general_content(lead: Lead) -> PreviewContent:
    name, area = lead.business_name, lead.area
    match Niche(lead.niche):
        case Niche.EVENT_CENTRE:
            headline, line = f"Plan your next event in {area}", "Send your date on WhatsApp and ask if it is free."
            about = f"{name} is an event centre in {area}. Send a message to arrange a visit."
        case Niche.CAR_PROPERTY:
            headline, line = f"See it in {area} before you pay", "Ask what is available and book an inspection."
            about = f"{name} is in {area}. Send a message to ask about a listing or book an inspection."
        case Niche.CLINIC_SPA:
            headline, line = f"Care in {area}", "Ask a question or book a visit on WhatsApp."
            about = f"{name} is in {area}. Send a message to book a visit."
        case Niche.HOTEL_SHORTLET:
            headline, line = f"Stay in {area}", "Send your dates and ask what is free."
            about = f"{name} is in {area}. Send your dates to ask about a room."
        case Niche.SALON_FOOD:
            headline, line = f"Your spot in {area}", "Send a message on WhatsApp to order or book."
            about = f"{name} is in {area}. Send a message to order or book a time."
        case Niche.SCHOOL:
            headline, line = f"Learning in {area}", "Ask about admission, fees and dates on WhatsApp."
            about = f"{name} is in {area}. Send a message to ask about admission or arrange a visit."
        case Niche.PROFESSIONAL:
            headline, line = f"Talk to us in {area}", "Tell us what you need and book a time."
            about = f"{name} is in {area}. Send a message to book a meeting."
        case Niche.CONTRACTOR:
            headline, line = f"Plan your project in {area}", "Tell us about the work and ask for a quote."
            about = f"{name} is in {area}. Send a message to describe the work or book a site visit."
        case Niche.FURNITURE:
            headline, line = f"See it in {area}", "Ask what is available, or tell us what you want made."
            about = f"{name} is in {area}. Send a message to ask about a piece or a room."
        case Niche.LOGISTICS:
            headline, line = f"Send it from {area}", "Tell us what it is and where it goes, and ask for a quote."
            about = f"{name} is in {area}. Send a message to ask about a delivery."
        case Niche.TRAVEL:
            headline, line = f"Plan your trip from {area}", "Send your dates and where you want to go."
            about = f"{name} is in {area}. Send a message to plan a trip or ask for a price."
    return PreviewContent(headline=headline[:90], subheadline=line, about=about)


def to_out(preview: Preview) -> PreviewOut:
    return PreviewOut(
        id=preview.id,
        lead_id=preview.lead_id,
        slug=preview.slug,
        url=preview_url(preview.slug),
        template_key=Niche(preview.template_key),
        content=PreviewContent.model_validate(preview.content),
        is_concept=preview.is_concept,
        is_published=preview.is_published,
        has_unpublished_changes=has_unpublished_changes(preview),
        version=preview.version,
        published_at=preview.published_at,
    )


def _snapshot(preview: Preview) -> dict[str, object]:
    return {"template_key": preview.template_key, "content": preview.content}


def has_unpublished_changes(preview: Preview) -> bool:
    return preview.is_published and preview.published_content != _snapshot(preview)


async def get_preview(db: AsyncSession, user_id: uuid.UUID, lead_id: uuid.UUID, *, lock: bool = False) -> Preview:
    query = select(Preview).where(Preview.lead_id == lead_id, Preview.user_id == user_id)
    preview = await db.scalar(query.with_for_update() if lock else query)
    if preview is None:
        raise not_found("A preview for this lead")
    return preview


async def start_preview(db: AsyncSession, user_id: uuid.UUID, lead_id: uuid.UUID) -> Preview:
    """Create the lead's preview, or return the one it already has."""
    lead = await get_lead(db, user_id, lead_id, lock=True)
    existing = await db.scalar(select(Preview).where(Preview.lead_id == lead.id))
    if existing is not None:
        return existing

    place = await db.get(Place, lead.place_id) if lead.place_id else None
    content = starter_content(lead, place.address if place else "")
    content.photo_ids = list(
        await db.scalars(
            select(Photo.id)
            .where(Photo.lead_id == lead.id, Photo.status == PhotoStatus.READY)
            .order_by(Photo.created_at)
            .limit(8)
        )
    )
    base = make_slug(lead.business_name, lead.area)
    for attempt in range(_SLUG_ATTEMPTS):
        # The slug is unique across all users, and other users' rows are hidden here,
        # so the constraint is the only reliable check.
        preview = Preview(
            lead_id=lead.id,
            user_id=user_id,
            slug=base if attempt == 0 else f"{base}-{secrets.token_hex(3)}",
            template_key=lead.niche,
            content=content.model_dump(mode="json"),
        )
        try:
            async with db.begin_nested():
                db.add(preview)
        except IntegrityError:
            continue
        await db.commit()
        await db.refresh(preview)
        return preview
    raise AppError(503, "slug_unavailable", "Could not make a link for this preview. Try again.")


async def save_draft(db: AsyncSession, user_id: uuid.UUID, lead_id: uuid.UUID, data: PreviewSave) -> Preview:
    preview = await get_preview(db, user_id, lead_id, lock=True)
    if preview.version != data.version:
        raise AppError(409, "stale", "This preview was changed somewhere else. Reload to see the latest version.")
    await _check_photos(db, user_id, lead_id, data.content.photo_ids)
    preview.template_key = data.template_key.value
    preview.content = data.content.model_dump(mode="json")
    preview.version += 1
    await db.commit()
    return preview


async def _check_photos(db: AsyncSession, user_id: uuid.UUID, lead_id: uuid.UUID, photo_ids: list[uuid.UUID]) -> None:
    if len(set(photo_ids)) != len(photo_ids):
        raise AppError(422, "invalid", "The same photo is listed twice.", fields={"content.photo_ids": "Duplicate"})
    if not photo_ids:
        return
    ready = await db.scalar(
        select(func.count()).where(
            Photo.id.in_(photo_ids),
            Photo.lead_id == lead_id,
            Photo.user_id == user_id,
            Photo.status == PhotoStatus.READY,
        )
    )
    if ready != len(photo_ids):
        raise AppError(422, "photo_not_ready", "A chosen photo is still being prepared or was removed.")


async def publish(db: AsyncSession, user_id: uuid.UUID, lead_id: uuid.UUID) -> Preview:
    lead = await get_lead(db, user_id, lead_id, lock=True)
    preview = await get_preview(db, user_id, lead_id, lock=True)
    content = PreviewContent.model_validate(preview.content)
    if lead.status == LeadStatus.ARCHIVED:
        raise AppError(409, "archived", "This lead is archived. Change its status before you publish.")
    if content.unreviewed:
        raise AppError(409, "unreviewed", "Confirm the lines written by AI before you publish.")
    await _check_photos(db, user_id, lead_id, content.photo_ids)
    preview.published_content = _snapshot(preview)
    preview.is_published = True
    preview.published_at = await db.scalar(select(func.now()))
    log(db, lead, EventKind.PREVIEW_PUBLISHED)
    advance(db, lead, LeadStatus.PREVIEW_READY)
    await db.commit()
    return preview


async def unpublish(db: AsyncSession, user_id: uuid.UUID, lead_id: uuid.UUID) -> Preview:
    preview = await get_preview(db, user_id, lead_id, lock=True)
    if not preview.is_concept:
        raise AppError(409, "live_site", "This site is live. Return it to a concept before you take it offline.")
    preview.is_published = False
    await db.commit()
    return preview


async def hand_over(db: AsyncSession, user_id: uuid.UUID, lead_id: uuid.UUID, *, handed_over: bool) -> Preview:
    """Take the concept label off once the client has paid, or put it back."""
    lead = await get_lead(db, user_id, lead_id, lock=True)
    preview = await get_preview(db, user_id, lead_id, lock=True)
    if handed_over and preview.is_concept:
        if not is_paid(lead.status):
            raise AppError(409, "no_deposit", "Set the lead to Deposit paid before you take the concept label off.")
        if not preview.is_published:
            raise AppError(409, "not_published", "Publish the preview before you hand it over.")
        log(db, lead, EventKind.HANDED_OVER)
    preview.is_concept = not handed_over
    await db.commit()
    return preview
