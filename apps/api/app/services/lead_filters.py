"""The filters of the leads page. The list and the exported call list share them."""

from datetime import UTC, datetime, timedelta
from typing import Annotated, Literal

from fastapi import Query
from sqlalchemy import ColumnElement, and_, case

from app.models import Lead, LeadStatus, Niche, Opportunity, Sector, User, WebsiteStatus

CallStatus = Literal["not_called", "no_answer", "call_back", "interested", "not_interested"]
FollowUp = Literal["due", "week", "later", "none"]


class LeadFilters:
    def __init__(
        self,
        q: Annotated[str, Query(max_length=80)] = "",
        status: LeadStatus | None = None,
        niche: Niche | None = None,
        sector: Sector | None = None,
        opportunity: Opportunity | None = None,
        website_status: WebsiteStatus | None = None,
        call_status: CallStatus | None = None,
        follow_up: FollowUp | None = None,
        area: Annotated[str, Query(max_length=60)] = "",
    ) -> None:
        self.q, self.status, self.area = q.strip(), status, area
        self.call_status, self.follow_up = call_status, follow_up
        self.equal = {
            Lead.niche: niche,
            Lead.sector: sector,
            Lead.opportunity: opportunity,
            Lead.website_status: website_status,
            Lead.area: area,
        }

    def conditions(self, user: User) -> list[ColumnElement[bool]]:
        found: list[ColumnElement[bool]] = [Lead.user_id == user.id]
        if self.status:
            found.append(Lead.status == self.status)
        elif self.call_status != "not_interested":
            # Archived leads stay out of the way until they are asked for. A no on the phone archives a lead.
            found.append(Lead.status != LeadStatus.ARCHIVED)
        if self.q:
            found.append(Lead.business_name.icontains(self.q, autoescape=True))
        found.extend(column == value for column, value in self.equal.items() if value)
        if self.call_status == "not_called":
            found.append(Lead.call_outcome.is_(None))
        elif self.call_status:
            found.append(Lead.call_outcome == self.call_status)
        if self.follow_up:
            found.append(_contact_is(self.follow_up))
        return found


def _contact_is(when: FollowUp) -> ColumnElement[bool]:
    """When the person should next reach out: the agreed call, or else the reminder."""
    at = case((Lead.status == LeadStatus.CALL_BOOKED, Lead.call_at), else_=Lead.follow_up_at)
    now = datetime.now(UTC)
    week = now + timedelta(days=7)
    match when:
        case "due":
            return at <= now
        case "week":
            return and_(at > now, at <= week)
        case "later":
            return at > week
        case "none":
            return at.is_(None)
