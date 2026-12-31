from datetime import UTC, datetime, timedelta

from fastapi import APIRouter
from sqlalchemy import select

from app.deps import CurrentUser, Db
from app.models import Lead, LeadStatus, User
from app.schemas import DashboardOut, LeadOut, ProfileOut, ProfileUpdate
from app.services.leads import count_by_status
from app.services.pitch import DEFAULT_TEMPLATE

router = APIRouter(tags=["account"])

FOLLOW_UP_AFTER = timedelta(days=3)
_LIST_LIMIT = 5


def _profile(user: User) -> ProfileOut:
    return ProfileOut(
        id=user.id,
        email=user.email,
        display_name=user.display_name,
        whatsapp_number=user.whatsapp_number,
        pitch_template=user.pitch_template or DEFAULT_TEMPLATE,
        license_tier=user.license_tier,
    )


@router.get("/me")
async def read_profile(user: CurrentUser) -> ProfileOut:
    return _profile(user)


@router.patch("/me")
async def update_profile(data: ProfileUpdate, user: CurrentUser, db: Db) -> ProfileOut:
    for name, value in data.model_dump(exclude_unset=True).items():
        setattr(user, name, value)
    await db.commit()
    return _profile(user)


@router.get("/dashboard")
async def read_dashboard(user: CurrentUser, db: Db) -> DashboardOut:
    async def pick(status: LeadStatus, *extra: object, order: object) -> list[LeadOut]:
        query = select(Lead).where(Lead.user_id == user.id, Lead.status == status, *extra)  # type: ignore[arg-type]
        rows = await db.scalars(query.order_by(order).limit(_LIST_LIMIT))  # type: ignore[arg-type]
        return [LeadOut.model_validate(row) for row in rows]

    overdue = Lead.last_pitched_at < datetime.now(UTC) - FOLLOW_UP_AFTER
    return DashboardOut(
        status_counts=await count_by_status(db, user.id),
        ready=await pick(LeadStatus.DEMO_READY, order=Lead.created_at),
        follow_ups=await pick(LeadStatus.PITCHED, overdue, order=Lead.last_pitched_at),
        replies=await pick(LeadStatus.REPLIED, order=Lead.last_pitched_at),
        calls=await pick(LeadStatus.CALL_BOOKED, order=Lead.call_at.asc().nulls_last()),
    )
