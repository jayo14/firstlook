"""Google ratings, read through the person's own Serper key.

A rating says two things about a lead. Many good reviews mean the business has customers, so it can
pay. Few reviews, or fewer than the places around it, are a problem it can see for itself.
"""

import asyncio
import math
import uuid
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from decimal import Decimal, InvalidOperation
from typing import Any

from fastapi.concurrency import run_in_threadpool
from pydantic import SecretStr
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Place, ServiceKey, SiteState, TopPlaces
from app.services.finder.overture import is_own_website
from app.services.finder.search import own_words, same_name
from app.services.finder.sites import check_site
from app.services.phone import read_phone
from app.services.research.tools import MAPS_CREDITS, TOOLS, ToolFailure, open_tool_key, search_maps

# Google's numbers are not kept longer than this.
KEEP_FOR = timedelta(days=30)
_AT_ONCE = 6
_SAME_PLACE_KM = 2.0
_TOPS_KEPT = 8
_COUNTRIES = {
    "NG": "Nigeria", "GH": "Ghana", "KE": "Kenya", "ZA": "South Africa", "GB": "United Kingdom",
    "US": "United States", "CA": "Canada", "IE": "Ireland", "DE": "Germany", "FR": "France", "NL": "Netherlands",
}  # fmt: skip


@dataclass(frozen=True)
class Listing:
    name: str
    address: str
    phone: str | None
    website: str | None
    rating: Decimal | None
    reviews: int
    lat: float | None
    lon: float | None


async def open_serper(db: AsyncSession, user_id: uuid.UUID) -> tuple[ServiceKey, SecretStr] | None:
    row = await db.scalar(
        select(ServiceKey).where(
            ServiceKey.user_id == user_id, ServiceKey.tool == "serper", ServiceKey.refused.is_(False)
        )
    )
    return (row, open_tool_key(row)) if row else None


def spend(row: ServiceKey, credits: int) -> None:
    if row.credits_left is not None:
        row.credits_left = max(row.credits_left - credits, 0)


def is_fresh(when: datetime | None) -> bool:
    return when is not None and when > datetime.now(UTC) - KEEP_FOR


def read_listings(body: dict[str, Any], country: str) -> list[Listing]:
    found = body.get("places")
    return [_listing(item, country) for item in found if isinstance(item, dict)] if isinstance(found, list) else []


def _listing(item: dict[str, Any], country: str) -> Listing:
    try:
        stars = Decimal(str(item["rating"])).quantize(Decimal("0.1"))
        rating = stars if 1 <= stars <= 5 else None
    except (KeyError, InvalidOperation):
        rating = None
    count, lat, lon = item.get("ratingCount"), item.get("latitude"), item.get("longitude")
    number = read_phone(str(item.get("phoneNumber") or ""), country)
    url = str(item.get("website") or "")
    return Listing(
        name=" ".join(str(item.get("title") or "").split())[:80],
        address=str(item.get("address") or ""),
        phone=number[0] if number else None,
        website=url[:500] if url.startswith(("http://", "https://")) and is_own_website(url) else None,
        rating=rating,
        reviews=min(count, 1_000_000) if isinstance(count, int) and count > 0 else 0,
        lat=float(lat) if isinstance(lat, int | float) else None,
        lon=float(lon) if isinstance(lon, int | float) else None,
    )


def _is_near(place: Place, listing: Listing, area: str) -> bool:
    if place.lat is None or place.lon is None or listing.lat is None or listing.lon is None:
        return area.lower() in listing.address.lower()
    north = (listing.lat - place.lat) * 111
    east = (listing.lon - place.lon) * 111 * math.cos(math.radians(place.lat))
    return math.hypot(north, east) <= _SAME_PLACE_KM


def find_listing(place: Place, listings: list[Listing], area: str) -> Listing | None:
    """The listing of this business. A rating of another business would be a false claim, so doubt means no."""
    if place.phone and (found := next((item for item in listings if item.phone == place.phone), None)):
        return found
    own = own_words(place.name)
    return next(
        (
            item
            for item in listings
            if (same_name(place.name, item.name) or (own and own == own_words(item.name)))
            and _is_near(place, item, area)
        ),
        None,
    )


async def _look(key: SecretStr, country: str, place: Place, area: str) -> tuple[Listing | None, SiteState | None]:
    near = (place.lat, place.lon) if place.lat is not None and place.lon is not None else None
    query = ", ".join(part for part in (place.name, area, _COUNTRIES.get(country)) if part)
    listing = find_listing(place, read_listings(await search_maps(TOOLS["serper"], key, query, near), country), area)
    if listing is None or listing.website is None or place.site_state == SiteState.WORKING:
        return listing, None
    return listing, await run_in_threadpool(check_site, listing.website)


def _keep(place: Place, listing: Listing | None, state: SiteState | None) -> None:
    now = datetime.now(UTC)
    place.rated_at = now
    place.rating = listing.rating if listing else None
    place.reviews = listing.reviews if listing else None
    if listing is None or state is None:
        return
    # Google also names their website, which the open data often misses.
    is_up = state in {SiteState.WORKING, SiteState.INSECURE}
    if is_up or place.website is None:
        place.site_state, place.website, place.site_checked_at = state.value, listing.website, now


async def rate_places(
    db: AsyncSession, row: ServiceKey, key: SecretStr, country: str, places: list[Place], area: str
) -> int:
    """Read the ratings that are missing or old. Returns how many of these businesses Google lists.

    Raises ToolFailure when Serper answered none of the questions.
    """
    due = [place for place in places if not is_fresh(place.rated_at)]
    await db.commit()  # Do not hold a database connection while waiting for Google.
    gate = asyncio.Semaphore(_AT_ONCE)

    async def look(place: Place) -> tuple[Listing | None, SiteState | None] | ToolFailure:
        async with gate:
            try:
                return await _look(key, country, place, area)
            except ToolFailure as failure:
                return failure

    answers = await asyncio.gather(*(look(place) for place in due))
    failures = [answer for answer in answers if isinstance(answer, ToolFailure)]
    for place, answer in zip(due, answers, strict=True):
        if not isinstance(answer, ToolFailure):
            _keep(place, *answer)
    spend(row, MAPS_CREDITS * (len(due) - len(failures)))
    row.refused = row.refused or any(failure.refused for failure in failures)
    await db.commit()
    if failures and len(failures) == len(due):
        raise failures[0]
    return sum(place.reviews is not None for place in places)


async def top_nearby(
    db: AsyncSession, user_id: uuid.UUID, country: str, place: Place, kind: str, area: str
) -> list[dict[str, Any]]:
    """The first three places of this kind that Google shows in the area, without the business itself."""
    query = ", ".join(part for part in (f"{kind} in {area}", _COUNTRIES.get(country)) if part)
    kept = await db.get(TopPlaces, query)
    if kept is None or not is_fresh(kept.checked_at):
        opened = await open_serper(db, user_id)
        if opened is None:
            return []
        row, key = opened
        await db.commit()
        try:
            listings = read_listings(await search_maps(TOOLS["serper"], key, query, None), country)
        except ToolFailure as failure:
            row.refused = failure.refused
            await db.commit()
            return []
        tops: list[dict[str, Any]] = [
            {"name": item.name, "rating": float(item.rating), "reviews": item.reviews, "phone": item.phone}
            for item in listings
            if item.rating is not None and item.reviews and area.lower() in item.address.lower()
        ][:_TOPS_KEPT]
        spend(row, MAPS_CREDITS)
        values = {"places": tops, "checked_at": datetime.now(UTC)}
        statement = insert(TopPlaces).values(query=query, **values)
        await db.execute(statement.on_conflict_do_update(index_elements=[TopPlaces.query], set_=values))
        await db.commit()
    else:
        tops = kept.places
    others = [
        top
        for top in tops
        if not (place.phone and top["phone"] == place.phone) and own_words(top["name"]) != own_words(place.name)
    ]
    return [{name: top[name] for name in ("name", "rating", "reviews")} for top in others[:3]]
