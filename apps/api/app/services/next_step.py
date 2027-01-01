"""What the person should do next with each lead, and which lead comes first."""

from datetime import UTC, datetime, timedelta
from enum import StrEnum
from typing import Any

from sqlalchemy import ColumnElement, and_, case, func, or_, select

from app.models import Lead, LeadStatus, Pitch, PitchKind


class NextStep(StrEnum):
    """In order of urgency. Someone who is waiting for an answer comes before someone new."""

    SEND_PREVIEW = "send_preview"
    SEND_PRICE = "send_price"
    CALL_BACK = "call_back"
    FOLLOW_UP = "follow_up"
    CALL_AGAIN = "call_again"
    FINISH = "finish"
    GET_DEPOSIT = "get_deposit"
    CALL = "call"
    MESSAGE = "message"
    CHECK_WEBSITE = "check_website"
    GIVE_UP = "give_up"
    WAIT = "wait"
    NONE = "none"


# A call is due a little before its time, so there is a moment to read the script.
_CALL_SOON = timedelta(hours=1)
_LAST_TRY = 3


def next_step() -> ColumnElement[str]:
    now = datetime.now(UTC)
    was_shown = select(Pitch.id).where(Pitch.lead_id == Lead.id, Pitch.kind == PitchKind.FIRST).exists()
    is_new = Lead.status.in_([LeadStatus.FOUND, LeadStatus.PREVIEW_READY])
    is_due = Lead.follow_up_at <= now
    return case(
        (Lead.status.in_([LeadStatus.COMPLETED, LeadStatus.ARCHIVED]), NextStep.NONE.value),
        (Lead.status == LeadStatus.DEPOSIT_PAID, NextStep.FINISH.value),
        (Lead.status == LeadStatus.PROPOSAL_SENT, NextStep.GET_DEPOSIT.value),
        (
            and_(Lead.status == LeadStatus.CALL_BOOKED, or_(Lead.call_at.is_(None), Lead.call_at <= now + _CALL_SOON)),
            NextStep.CALL_BACK.value,
        ),
        (Lead.status == LeadStatus.CALL_BOOKED, NextStep.WAIT.value),
        (and_(Lead.status == LeadStatus.REPLIED, was_shown), NextStep.SEND_PRICE.value),
        (Lead.status == LeadStatus.REPLIED, NextStep.SEND_PREVIEW.value),
        (and_(is_new, Lead.found_website.is_not(None)), NextStep.CHECK_WEBSITE.value),
        (and_(is_new, Lead.phone.is_not(None)), NextStep.CALL.value),
        (is_new, NextStep.MESSAGE.value),
        # Contacted, and no answer yet.
        (and_(is_due, Lead.follow_up_step >= _LAST_TRY), NextStep.GIVE_UP.value),
        (and_(is_due, Lead.last_pitched_at.is_not(None)), NextStep.FOLLOW_UP.value),
        (is_due, NextStep.CALL_AGAIN.value),
        else_=NextStep.WAIT.value,
    )


def most_urgent_first() -> list[ColumnElement[Any]]:
    step = next_step()
    return [
        case({item.value: place for place, item in enumerate(NextStep)}, value=step),
        func.coalesce(Lead.call_at, Lead.follow_up_at).asc().nulls_last(),
        # Among new ones, many reviews mean many customers, so they can pay.
        Lead.reviews.desc().nulls_last(),
        Lead.created_at.desc(),
        Lead.id.asc(),
    ]
