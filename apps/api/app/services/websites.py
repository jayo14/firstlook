"""What is known about a lead's website, and how to say it."""

from datetime import UTC, datetime
from urllib.parse import urlsplit

from app.models import Lead, Opportunity, SiteState, WebsiteStatus
from app.services.sectors import plain_words

_STATUS = {
    SiteState.NONE: WebsiteStatus.NONE,
    SiteState.SOCIAL: WebsiteStatus.NONE,
    SiteState.UNCHECKED: WebsiteStatus.UNSURE,
    SiteState.BROKEN: WebsiteStatus.DEAD,
    SiteState.PARKED: WebsiteStatus.PARKED,
    SiteState.INSECURE: WebsiteStatus.LIVE,
    SiteState.WORKING: WebsiteStatus.LIVE,
}
_WORDS = {
    WebsiteStatus.NONE: {"none", "no", "no website"},
    WebsiteStatus.DEAD: {"dead", "broken", "down", "not loading"},
    WebsiteStatus.PARKED: {"parked", "placeholder", "for sale"},
    WebsiteStatus.UNSURE: {"", "unsure", "unknown", "not sure"},
    WebsiteStatus.LIVE: {"live", "working", "yes"},
}


def status_of(state: SiteState | str) -> WebsiteStatus:
    return _STATUS[SiteState(state)]


def parse_website_status(raw: str) -> str:
    """Read the status in an imported file. Unknown words are returned as they are, so they can be refused."""
    words = plain_words(raw)
    return next((status.value for status, names in _WORDS.items() if words in names), raw)


def set_website_status(lead: Lead, status: WebsiteStatus) -> None:
    """Keep the reason for the lead in step, so a message never says something else about the website."""
    lead.website_status = status.value
    if status in {WebsiteStatus.DEAD, WebsiteStatus.PARKED} and lead.opportunity == Opportunity.NO_WEBSITE:
        lead.opportunity = Opportunity.BROKEN_WEBSITE.value
    elif status is WebsiteStatus.NONE and lead.opportunity == Opportunity.BROKEN_WEBSITE:
        lead.opportunity = Opportunity.NO_WEBSITE.value


def confirm_website_status(lead: Lead, status: WebsiteStatus) -> None:
    """The person says what they saw. It counts as a check, so FirstLook does not look again by itself."""
    set_website_status(lead, status)
    if status is not WebsiteStatus.UNSURE:
        lead.site_checked_at = datetime.now(UTC)


def website_evidence(lead: Lead) -> str:
    """What was seen and when, in one line for a call list."""
    day = f"{lead.site_checked_at:%-d %b %Y}" if lead.site_checked_at else ""
    seen = f", checked {day}" if day else ""
    url = lead.found_website or lead.existing_url
    site = (urlsplit(url).hostname or "").removeprefix("www.") if url else "Their website"
    match WebsiteStatus(lead.website_status):
        case WebsiteStatus.NONE:
            return f"No website found{seen}"
        case WebsiteStatus.DEAD:
            return f"{site} does not load{seen}"
        case WebsiteStatus.PARKED:
            return f"{site} shows a parked or placeholder page{seen}"
        case WebsiteStatus.LIVE:
            is_insecure = url == lead.existing_url and lead.opportunity == Opportunity.BROKEN_WEBSITE
            return f"{site} loads{' without a secure connection' if is_insecure and url else ''}{seen}"
        case WebsiteStatus.UNSURE:
            return "Not checked yet" if not url else f"Not checked yet. Listed: {site}"
