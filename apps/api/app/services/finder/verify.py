"""The last check before a business becomes a lead: does it really have no working website?"""

import logging
import uuid
from datetime import UTC, datetime
from typing import Any
from urllib.parse import urlsplit

import httpx
from fastapi.concurrency import run_in_threadpool
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError
from app.models import Lead, Niche, Place, Sector, SiteState, User
from app.services.finder.overture import is_own_website
from app.services.finder.ratings import is_fresh, open_serper, rate_places, spend, top_nearby
from app.services.finder.search import (
    Business,
    SearchUnavailableError,
    examine,
    first_of_theirs,
    new_client,
    own_words,
    rare_words,
    same_name,
)
from app.services.finder.sites import check_site
from app.services.finder.trades import SEARCHES, SECTOR_SEARCHES
from app.services.leads import get_lead
from app.services.research.tools import TOOLS, ToolFailure, search_google
from app.services.websites import set_website_status, status_of

logger = logging.getLogger(__name__)

_MAX_PAGES = 4


def _examine(place: Place) -> tuple[SiteState, str | None]:
    with new_client() as client:
        return examine(client, place)


def _pick(business: Business, results: list[dict[str, Any]]) -> tuple[SiteState, str] | None:
    """Open the results that could be theirs, and keep the first that is."""
    hosts: dict[str, None] = {}
    for body in results:
        # Google's own box about the business names its website.
        box = body.get("knowledgeGraph") or {}
        url = str(box.get("website") or "")
        if is_own_website(url) and same_name(business.name, str(box.get("title"))):
            state = check_site(url)
            if state in {SiteState.WORKING, SiteState.INSECURE}:
                return state, url[:500]
        for item in body.get("organic") or []:
            link, title = str(item.get("link") or ""), str(item.get("title") or "")
            host = urlsplit(link).hostname
            if not host or not is_own_website(link):
                continue
            # Directories show the same phone number, so the address has to look like the name,
            # or the result has to be the front page of a site with that name.
            is_front = urlsplit(link).path in {"", "/"}
            if _looks_like(business.name, host) or (is_front and same_name(business.name, title)):
                hosts.setdefault(host)
    found = first_of_theirs(business, list(hosts)[:_MAX_PAGES])
    return (check_site(found), found) if found else None


def _looks_like(name: str, host: str) -> bool:
    """Whether an address could belong to this name. The page itself still has to prove it."""
    plain, whole = host.replace("-", ""), "".join(own_words(name))
    return (len(whole) >= 6 and whole in plain) or any(len(word) >= 5 and word in plain for word in rare_words(name))


async def _google(db: AsyncSession, user_id: uuid.UUID, country: str, place: Place, area: str) -> bool:
    """Search Google with the person's own Serper key. Returns whether the search finished."""
    opened = await open_serper(db, user_id)
    if opened is None:
        return is_fresh(place.searched_at)
    row, key = opened
    try:
        # Google Maps comes first. It has the rating, and usually the website too.
        await rate_places(db, row, key, country, [place], area)
    except ToolFailure as failure:
        if failure.refused:
            return is_fresh(place.searched_at)
    if place.site_state == SiteState.WORKING or is_fresh(place.searched_at):
        return True
    await db.commit()
    queries = [f"{place.name} {area}"]
    if place.phone:
        local = f'"0{place.phone[3:]}" OR ' if place.phone.startswith("234") else ""
        queries.append(f'{local}"+{place.phone}"')
    try:
        results = [await search_google(TOOLS["serper"], key, query, country) for query in queries]
        found = await run_in_threadpool(_pick, Business.of(place), results)
    except ToolFailure as failure:
        row.refused = failure.refused
        await db.commit()
        return False
    except httpx.HTTPError:
        return False
    spend(row, len(queries))
    place.searched_at = datetime.now(UTC)
    if found:
        place.site_state, place.website = found[0].value, found[1]
        place.site_checked_at = place.searched_at
    await db.commit()
    return True


async def verify_place(db: AsyncSession, user_id: uuid.UUID, country: str, place: Place, area: str) -> bool:
    """Update what is known about this business. Returns True when Google was searched too."""
    if place.site_state == SiteState.UNCHECKED or place.site_checked_at is None:
        await db.commit()  # Do not hold a database connection while waiting for websites.
        try:
            state, website = await run_in_threadpool(_examine, place)
            place.site_state, place.website = state.value, website
            place.site_checked_at = datetime.now(UTC)
            await db.commit()
        except SearchUnavailableError:
            logger.warning("Could not finish the website search for place %s", place.id)
    if place.site_state == SiteState.WORKING:
        return False
    return await _google(db, user_id, country, place, area)


async def verify_lead(db: AsyncSession, user: User, lead_id: uuid.UUID) -> Lead:
    """The same check for a lead added by hand or from a file. It reports, and the person decides."""
    lead = await get_lead(db, user.id, lead_id)
    # Never saved. It only carries the details the check needs.
    place = Place(
        id=str(lead.id), name=lead.business_name, phone=lead.phone, email=lead.email, address=lead.area,
        website=lead.existing_url, facebook_url=lead.facebook_url, instagram_handle=lead.instagram_handle,
        site_state=SiteState.UNCHECKED.value, rating=lead.rating, reviews=lead.reviews, rated_at=lead.rated_at,
    )  # fmt: skip
    searched = await verify_place(db, user.id, user.country, place, lead.area)
    if place.site_state == SiteState.UNCHECKED:
        raise AppError(503, "unavailable", "Could not check for a website. Try again in a minute.")

    kind = SECTOR_SEARCHES[Sector(lead.sector)] if lead.sector else SEARCHES.get(Niche(lead.niche))
    nearby = await top_nearby(db, user.id, user.country, place, kind, lead.area) if kind and place.rated_at else []

    lead = await get_lead(db, user.id, lead_id, lock=True)
    lead.rating, lead.reviews, lead.rated_at = place.rating, place.reviews, place.rated_at
    lead.nearby = nearby or lead.nearby
    is_up = place.site_state in {SiteState.WORKING, SiteState.INSECURE}
    # An old website that loads without a secure connection is already known to be the reason for the lead.
    known = place.site_state == SiteState.INSECURE and place.website == lead.existing_url
    lead.found_website = place.website if is_up and not known else None
    set_website_status(lead, status_of(place.site_state))
    lead.site_checked_at = datetime.now(UTC)
    if lead.found_website:
        lead.verification_checks = {**lead.verification_checks, "no_site": False}
    elif searched:
        lead.verification_checks = {**lead.verification_checks, "no_site": True}
    await db.commit()
    return lead
