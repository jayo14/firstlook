from datetime import UTC, datetime, timedelta

from fastapi import APIRouter
from sqlalchemy import Select, select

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
    now = datetime.now(UTC)
    own = select(Lead).where(Lead.user_id == user.id).limit(_LIST_LIMIT)

    async def read(query: Select[Lead]) -> list[LeadOut]:
        return [LeadOut.model_validate(lead) for lead in await db.scalars(query)]

    overdue = own.where(Lead.status == LeadStatus.PITCHED, Lead.last_pitched_at < now - FOLLOW_UP_AFTER)
    return DashboardOut(
        status_counts=await count_by_status(db, user.id),
        ready=await read(own.where(Lead.status == LeadStatus.DEMO_READY).order_by(Lead.created_at)),
        follow_ups=await read(overdue.order_by(Lead.last_pitched_at)),
        replies=await read(own.where(Lead.status == LeadStatus.REPLIED).order_by(Lead.last_pitched_at)),
        # Upcoming calls first, then missed ones, then those without a time.
        calls=await read(
            own.where(Lead.status == LeadStatus.CALL_BOOKED).order_by((Lead.call_at < now).nulls_last(), Lead.call_at)
        ),
    )
