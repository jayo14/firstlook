import uuid

from pydantic import ValidationError
from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError, not_found
from app.models import Lead, LeadStatus, Niche, Preview
from app.schemas import ImportRow, ImportRowResult, LeadCreate, LeadUpdate

_NICHE_WORDS = {
    Niche.EVENT_CENTRE: {"event", "events", "event centre", "event center", "event hall", "hall"},
    Niche.CAR_PROPERTY: {
        "car", "cars", "car dealer", "cars and property", "property", "real estate", "auto", "car property",
    },
    Niche.SALON_FOOD: {
        "salon", "food", "restaurant", "salon and food", "barber", "spa", "kitchen", "catering", "salon food",
    },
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


async def create_lead(db: AsyncSession, user_id: uuid.UUID, data: LeadCreate) -> Lead:
    lead = Lead(user_id=user_id, **data.model_dump())
    db.add(lead)
    try:
        await db.commit()
    except IntegrityError as exc:
        raise duplicate_phone() from exc
    await db.refresh(lead)
    return lead


async def update_lead(db: AsyncSession, user_id: uuid.UUID, lead_id: uuid.UUID, data: LeadUpdate) -> Lead:
    lead = await get_lead(db, user_id, lead_id, lock=True)
    changes = data.model_dump(exclude_unset=True)
    status = changes.pop("status", None)
    if status is not None and status != lead.status:
        await _change_status(db, lead, LeadStatus(status))
    for name, value in changes.items():
        setattr(lead, name, value)
    try:
        await db.commit()
    except IntegrityError as exc:
        raise duplicate_phone() from exc
    return lead


async def _change_status(db: AsyncSession, lead: Lead, status: LeadStatus) -> None:
    """Keep the pipeline and the public page in step.

    LIVE is set only by publishing the site as live. Leaving LIVE puts the
    concept strip back, and archiving takes a concept page offline.
    """
    if status is LeadStatus.LIVE:
        raise AppError(409, "use_go_live", "Mark the preview as live to move this lead to Live.")
    preview = await db.scalar(select(Preview).where(Preview.lead_id == lead.id).with_for_update())
    if preview is not None:
        if status is LeadStatus.ARCHIVED:
            if preview.is_concept:
                preview.is_published = False
        elif lead.status == LeadStatus.LIVE:
            preview.is_concept = True
    lead.status = status.value


def _parse_niche(raw: str) -> str:
    words = " ".join(raw.lower().replace("_", " ").replace("&", " and ").replace("/", " ").split())
    return next((niche.value for niche, names in _NICHE_WORDS.items() if words in names), raw)


async def check_import(db: AsyncSession, user_id: uuid.UUID, rows: list[ImportRow]) -> list[ImportRowResult]:
    results: list[ImportRowResult] = []
    first_seen: dict[str, int] = {}
    for index, row in enumerate(rows):
        try:
            lead = LeadCreate.model_validate(
                {
                    "business_name": row.business_name,
                    "niche": _parse_niche(row.niche),
                    "area": row.area,
                    "phone": row.phone,
                    "instagram_handle": row.instagram_url,
                    "existing_url": row.existing_url,
                    "notes": row.notes,
                }
            )
        except ValidationError as exc:
            errors = {str(item["loc"][0]): _row_message(str(item["loc"][0]), item["msg"]) for item in exc.errors()}
            results.append(ImportRowResult(index=index, errors=errors, lead=None))
            continue
        earlier = first_seen.setdefault(lead.phone, index)
        errors = {} if earlier == index else {"phone": f"Same phone number as row {earlier + 1}."}
        results.append(ImportRowResult(index=index, errors=errors, lead=lead))

    existing = set(await db.scalars(select(Lead.phone).where(Lead.user_id == user_id, Lead.phone.in_(first_seen))))
    for result in results:
        if result.lead and result.lead.phone in existing:
            result.errors = {"phone": "You already have a lead with this phone number."}
    return results


def _row_message(field: str, message: str) -> str:
    if field == "niche":
        return "Use event centre, cars and property, or salon and food."
    if field in {"business_name", "area"} and "at least 1" in message:
        return "This is empty."
    return message.removeprefix("Value error, ")


async def import_leads(db: AsyncSession, user_id: uuid.UUID, leads: list[LeadCreate]) -> int:
    created = await db.scalars(
        insert(Lead)
        .values([{"user_id": user_id, **lead.model_dump()} for lead in leads])
        .on_conflict_do_nothing(constraint="leads_user_phone_key")
        .returning(Lead.id)
    )
    total = len(created.all())
    await db.commit()
    return total
