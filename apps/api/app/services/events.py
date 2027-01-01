from datetime import UTC, datetime, timedelta
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from app.models import EventKind, Lead, LeadEvent, LeadStatus

FIRST_FOLLOW_UP = timedelta(days=3)
SECOND_FOLLOW_UP = timedelta(days=4)
LAST_CHECK = timedelta(days=3)

_ORDER: list[LeadStatus] = [status for status in LeadStatus if status is not LeadStatus.ARCHIVED]
# From here on the business is talking, so reminders to chase it stop.
_TALKING = set(_ORDER[_ORDER.index(LeadStatus.REPLIED) :])
_PAID = {LeadStatus.DEPOSIT_PAID, LeadStatus.COMPLETED}


def is_talking(status: str) -> bool:
    return LeadStatus(status) in _TALKING


def is_paid(status: str) -> bool:
    return LeadStatus(status) in _PAID


def log(db: AsyncSession, lead: Lead, kind: EventKind, **detail: Any) -> None:
    db.add(LeadEvent(lead_id=lead.id, user_id=lead.user_id, kind=kind.value, detail=detail))


def set_status(db: AsyncSession, lead: Lead, status: LeadStatus) -> None:
    if lead.status == status:
        return
    log(db, lead, EventKind.STATUS_CHANGED, before=lead.status, after=status.value)
    lead.status = status.value
    if status in _TALKING or status is LeadStatus.ARCHIVED:
        lead.follow_up_at = None


def advance(db: AsyncSession, lead: Lead, status: LeadStatus) -> None:
    """Move a lead forward to a stage, and never backwards."""
    current = LeadStatus(lead.status)
    if current is not LeadStatus.ARCHIVED and _ORDER.index(status) > _ORDER.index(current):
        set_status(db, lead, status)


def schedule_after_message(lead: Lead, *, is_first: bool) -> None:
    """Plan the next reminder: day 3, then day 7, then a last look at whether to archive."""
    if is_talking(lead.status):
        return
    lead.follow_up_step = 1 if is_first else min(lead.follow_up_step + 1, 3)
    wait = {1: FIRST_FOLLOW_UP, 2: SECOND_FOLLOW_UP, 3: LAST_CHECK}[lead.follow_up_step]
    lead.follow_up_at = datetime.now(UTC) + wait


def schedule_after_missed_call(lead: Lead) -> None:
    """Try again tomorrow. After the third time, the reminder asks whether to archive."""
    if is_talking(lead.status):
        return
    lead.follow_up_step = min(lead.follow_up_step + 1, 3)
    lead.follow_up_at = datetime.now(UTC) + timedelta(days=1)
