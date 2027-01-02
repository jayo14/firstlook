import uuid
from collections.abc import Mapping
from typing import Any

from pydantic import ValidationError
from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError, describe_problem, not_found
from app.models import EventKind, Lead, LeadEvent, LeadSource, LeadStatus, Niche, Preview, Sector, User, WebsiteStatus
from app.schemas import ImportRow, ImportRowResult, LeadCreate, LeadUpdate
from app.services.contacts import clean_phone, require_contact
from app.services.events import is_paid, log, set_status
from app.services.sectors import SECTORS, parse_sector, plain_words
from app.services.websites import confirm_website_status, parse_website_status

# Words for the wider types. The sectors have their own, which are tried first.
_NICHE_WORDS = {
    Niche.CAR_PROPERTY: {"cars and property", "car property"},
    Niche.CLINIC_SPA: {"clinic and spa", "clinic spa"},
    Niche.SALON_FOOD: {
        "salon", "food", "restaurant", "salon and food", "barber", "spa", "kitchen", "catering", "salon food",
    },
    Niche.SCHOOL: {"training", "training institute", "school and training"},
    Niche.PROFESSIONAL: {
        "accountant", "accounting", "consultant", "consulting", "professional", "law and consulting",
    },
    Niche.CONTRACTOR: {"engineering", "building and solar"},
    Niche.FURNITURE: {"furniture", "interior", "interiors", "interior design", "furniture and interiors"},
    Niche.TRAVEL: {"travel", "tours", "travel agency", "car hire", "car rental", "travel and car hire"},
}  # fmt: skip


def duplicate_phone() -> AppError:
    message = "You already have a lead with this phone number."
    return AppError(409, "duplicate_phone", message, fields={"phone": message})


async def get_lead(db: AsyncSession, user_id: uuid.UUID, lead_id: uuid.UUID, *, lock: bool = False) -> Lead:
    query = select(Lead).where(Lead.id == lead_id, Lead.user_id == user_id)
    lead = await db.scalar(query.with_for_update() if lock else query)
    if lead is None:
        raise not_found("This lead")
    return lead


async def count_by_status(db: AsyncSession, user_id: uuid.UUID) -> dict[LeadStatus, int]:
    rows = await db.execute(select(Lead.status, func.count()).where(Lead.user_id == user_id).group_by(Lead.status))
    found = {status: total for status, total in rows}
    return {status: found.get(status.value, 0) for status in LeadStatus}


async def create_lead(db: AsyncSession, user: User, data: LeadCreate) -> Lead:
    values = data.model_dump() | {"phone": clean_phone(data.phone, user.country)}
    lead = Lead(user_id=user.id, currency=user.currency, source=LeadSource.MANUAL.value, **values)
    confirm_website_status(lead, data.website_status)
    require_contact(lead)
    return await add_lead(db, lead)


async def add_lead(db: AsyncSession, lead: Lead) -> Lead:
    db.add(lead)
    try:
        await db.flush()
        log(db, lead, EventKind.ADDED, source=lead.source)
        await db.commit()
    except IntegrityError as exc:
        raise duplicate_phone() from exc
    await db.refresh(lead)
    return lead


async def update_lead(db: AsyncSession, user: User, lead_id: uuid.UUID, data: LeadUpdate) -> Lead:
    lead = await get_lead(db, user.id, lead_id, lock=True)
    before = lead.website_status
    changes = data.model_dump(exclude_unset=True)
    if "phone" in changes:
        changes["phone"] = clean_phone(data.phone, user.country)
    status = changes.pop("status", None)
    website_status = changes.pop("website_status", None)
    changes = {name: value for name, value in changes.items() if getattr(lead, name) != value}
    for name, value in changes.items():
        setattr(lead, name, value)
    if changes.keys() & {"business_name", "area", "phone", "email", "existing_url"}:
        # The last website check was about other details.
        lead.site_checked_at, lead.found_website = None, None
        lead.website_status = WebsiteStatus.UNSURE.value
        lead.rating, lead.reviews, lead.rated_at, lead.nearby = None, None, None, []
    if "niche" in changes and lead.sector and SECTORS[Sector(lead.sector)].niche != lead.niche:
        lead.sector = None
    if website_status is not None and website_status != before:
        confirm_website_status(lead, WebsiteStatus(website_status))
    elif (
        "verification_checks" in changes
        and lead.verification_checks["no_site"]
        and lead.website_status == WebsiteStatus.UNSURE
    ):
        confirm_website_status(lead, WebsiteStatus.NONE)
    if changes.keys() & {"phone", "email", "instagram_handle", "facebook_url"}:
        require_contact(lead)
    if status is not None and status != lead.status:
        await change_status(db, lead, LeadStatus(status))
    try:
        await db.commit()
    except IntegrityError as exc:
        raise duplicate_phone() from exc
    return lead


async def change_status(db: AsyncSession, lead: Lead, status: LeadStatus) -> None:
    """Keep the pipeline and the public page in step.

    Archiving takes a concept page offline. A page that was handed over goes back
    to being a concept when the lead moves to a stage before the deposit.
    """
    preview = await db.scalar(select(Preview).where(Preview.lead_id == lead.id).with_for_update())
    if preview is not None:
        if status is LeadStatus.ARCHIVED:
            if preview.is_concept:
                preview.is_published = False
        elif not is_paid(status):
            preview.is_concept = True
    set_status(db, lead, status)


def _parse_niche(raw: str) -> str:
    words = plain_words(raw)
    return next((niche.value for niche, names in _NICHE_WORDS.items() if words in names), raw)


async def check_import(db: AsyncSession, user: User, rows: list[ImportRow]) -> list[ImportRowResult]:
    results: list[ImportRowResult] = []
    first_seen: dict[str, int] = {}
    for index, row in enumerate(rows):
        try:
            lead = LeadCreate.model_validate(
                {
                    "business_name": row.business_name,
                    "niche": _parse_niche(row.niche),
                    "sector": parse_sector(row.niche),
                    "website_status": parse_website_status(row.website_status),
                    "area": row.area,
                    "phone": row.phone,
                    "email": row.email,
                    "instagram_handle": row.instagram_url,
                    "existing_url": row.existing_url,
                    "notes": row.notes,
                }
            )
        except ValidationError as exc:
            errors = {str(item["loc"][0]): _row_problem(item) for item in exc.errors()}
            results.append(ImportRowResult(index=index, errors=errors, lead=None))
            continue
        try:
            lead.phone = clean_phone(lead.phone, user.country)
        except AppError as exc:
            results.append(ImportRowResult(index=index, errors=exc.fields, lead=None))
            continue
        errors = {}
        if lead.phone:
            earlier = first_seen.setdefault(lead.phone, index)
            errors = {} if earlier == index else {"phone": f"Same phone number as row {earlier + 1}."}
        elif not (lead.email or lead.instagram_handle):
            errors = {"phone": "Add a phone number, an email or an Instagram name."}
        results.append(ImportRowResult(index=index, errors=errors, lead=lead))

    existing = set(await db.scalars(select(Lead.phone).where(Lead.user_id == user.id, Lead.phone.in_(first_seen))))
    for result in results:
        if result.lead and result.lead.phone in existing:
            result.errors = {"phone": "You already have a lead with this phone number."}
    return results


def _row_problem(error: Mapping[str, Any]) -> str:
    if error["loc"][0] == "niche":
        return "Use a sector from the list, such as construction, quarry, law firm or private school."
    return describe_problem(error)


def _import_values(data: LeadCreate) -> dict[str, Any]:
    lead = Lead(**data.model_dump())
    confirm_website_status(lead, data.website_status)
    return data.model_dump() | {"opportunity": lead.opportunity, "site_checked_at": lead.site_checked_at}


async def import_leads(db: AsyncSession, user: User, leads: list[LeadCreate]) -> int:
    shared = {"user_id": user.id, "currency": user.currency, "source": LeadSource.CSV.value}
    created = await db.scalars(
        insert(Lead)
        .values([shared | _import_values(lead) for lead in leads])
        .on_conflict_do_nothing(constraint="leads_user_phone_key")
        .returning(Lead.id)
    )
    ids = created.all()
    db.add_all(
        LeadEvent(lead_id=lead_id, user_id=user.id, kind=EventKind.ADDED.value, detail={"source": "csv"})
        for lead_id in ids
    )
    await db.commit()
    return len(ids)
