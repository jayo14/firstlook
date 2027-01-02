import uuid
from datetime import UTC, datetime, timedelta
from typing import Annotated, Any
from urllib.parse import urlsplit

from fastapi import APIRouter, Query
from sqlalchemy import ColumnElement, func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError, not_found
from app.core.rate_limit import enforce_limit
from app.deps import CurrentUser, Db
from app.models import Area, Lead, LeadSource, LoadStatus, Opportunity, Place, SavedSearch, SiteState
from app.schemas import (
    AreaOut,
    Bucket,
    FinderPage,
    FinderSave,
    FoundPlaceOut,
    LeadOut,
    RatingsIn,
    RatingsOut,
    SavedSearchIn,
    SavedSearchOut,
)
from app.services.finder.areas import find_areas
from app.services.finder.ratings import open_serper, rate_places, top_nearby
from app.services.finder.trades import ALL_TRADES, TRADES
from app.services.finder.verify import verify_place
from app.services.jobs import enqueue
from app.services.leads import add_lead
from app.services.research.tools import ToolFailure
from app.services.websites import status_of
from app.worker.tasks import check_sites, load_area

router = APIRouter(prefix="/finder", tags=["finder"])

_FRESH_FOR = timedelta(days=60)
_LOAD_TIMEOUT = timedelta(minutes=10)
_MAX_SAVED_SEARCHES = 30

_BUCKETS: dict[Bucket, ColumnElement[bool]] = {
    "no_website": Place.site_state.in_([SiteState.NONE, SiteState.SOCIAL]),
    "broken_website": Place.site_state.in_([SiteState.BROKEN, SiteState.PARKED, SiteState.INSECURE]),
    "has_website": Place.site_state.in_([SiteState.WORKING, SiteState.UNCHECKED]),
}


def _known_trade(trade: str) -> str:
    if trade != ALL_TRADES and trade not in TRADES:
        raise AppError(422, "invalid", "Choose a kind of business from the list.", fields={"trade": "Unknown"})
    return trade


@router.get("/areas")
async def search_areas(
    user: CurrentUser, db: Db, q: Annotated[str, Query(min_length=2, max_length=80)]
) -> list[AreaOut]:
    await enforce_limit("finder-areas", str(user.id), limit=60, window_seconds=3600)
    return [AreaOut.model_validate(area) for area in await find_areas(db, q, user.country)]


async def _get_area(db: AsyncSession, area_id: uuid.UUID, *, lock: bool = False) -> Area:
    area = await db.get(Area, area_id, with_for_update=lock or None)
    if area is None:
        raise not_found("This area")
    return area


@router.post("/areas/{area_id}/load")
async def start_loading(area_id: uuid.UUID, user: CurrentUser, db: Db) -> AreaOut:
    """Make sure the businesses of this area are in the database. Safe to call again at any time."""
    area = await _get_area(db, area_id, lock=True)
    now = datetime.now(UTC)
    is_fresh = area.status == LoadStatus.READY and area.loaded_at and area.loaded_at > now - _FRESH_FOR
    is_running = area.status == LoadStatus.LOADING and area.requested_at and area.requested_at > now - _LOAD_TIMEOUT
    if is_fresh or is_running:
        return AreaOut.model_validate(area)

    await enforce_limit("finder-load", str(user.id), limit=20, window_seconds=86_400)
    area.status, area.requested_at = LoadStatus.LOADING.value, now
    await db.commit()
    if not await enqueue(load_area, str(area.id)):
        area.status = LoadStatus.FAILED.value
        await db.commit()
    return AreaOut.model_validate(area)


@router.get("/areas/{area_id}")
async def read_area(area_id: uuid.UUID, user: CurrentUser, db: Db) -> AreaOut:
    return AreaOut.model_validate(await _get_area(db, area_id))


def _inside(area: Area, trade: str) -> list[ColumnElement[bool]]:
    return [
        Place.lon.between(area.west, area.east),
        Place.lat.between(area.south, area.north),
        *([] if trade == ALL_TRADES else [Place.trades.contains([trade])]),
    ]


@router.get("/places")
async def search_places(
    user: CurrentUser,
    db: Db,
    area_id: uuid.UUID,
    trade: str,
    bucket: Bucket = "no_website",
    mobile_only: bool = False,
    page: Annotated[int, Query(ge=1, le=1000)] = 1,
    page_size: Annotated[int, Query(ge=1, le=50)] = 24,
) -> FinderPage:
    area = await _get_area(db, area_id)
    scope = _inside(area, _known_trade(trade))
    if mobile_only:
        scope.append(Place.is_mobile.is_(True))

    counts = {
        name: await db.scalar(select(func.count()).select_from(Place).where(*scope, rule)) or 0
        for name, rule in _BUCKETS.items()
    }
    checking = await db.scalar(select(func.count()).select_from(Place).where(*scope, Place.site_checked_at.is_(None)))
    # A business counts as saved when its record or its phone number is already in the pipeline.
    lead_id = (
        select(Lead.id)
        .where(Lead.user_id == user.id, (Lead.place_id == Place.id) | (Lead.phone == Place.phone))
        .limit(1)
        .scalar_subquery()
    )
    rows = await db.execute(
        select(Place, lead_id)
        .where(*scope, _BUCKETS[bucket])
        .order_by(
            # Many reviews mean many customers, so those businesses can pay and come first.
            Place.reviews.desc().nulls_last(),
            Place.is_mobile.desc(),
            Place.confidence.desc(),
            Place.id,
        )
        .limit(page_size)
        .offset((page - 1) * page_size)
    )
    return FinderPage(
        items=[_place_out(place, saved_as) for place, saved_as in rows],
        total=counts[bucket],
        page=page,
        page_size=page_size,
        counts=counts,
        checking=checking or 0,
    )


def _place_out(place: Place, lead_id: uuid.UUID | None) -> FoundPlaceOut:
    fields: dict[str, Any] = {name: getattr(place, name) for name in FoundPlaceOut.model_fields if name != "lead_id"}
    return FoundPlaceOut(**fields, lead_id=lead_id)


@router.post("/sites/check", status_code=202)
async def start_site_checks(area_id: uuid.UUID, trade: str, user: CurrentUser, db: Db) -> None:
    """Check the websites of one or every kind of business in an area, to find the ones that are broken."""
    area = await _get_area(db, area_id)
    await enforce_limit("finder-sites", str(user.id), limit=60, window_seconds=3600)
    if not await enqueue(check_sites, str(area.id), _known_trade(trade)):
        raise AppError(503, "unavailable", "Could not start the website check. Try again in a minute.")


@router.post("/ratings")
async def read_ratings(data: RatingsIn, user: CurrentUser, db: Db) -> RatingsOut:
    """Read the Google ratings of the businesses on one page of a search, with the person's own Serper key."""
    area = await _get_area(db, data.area_id)
    await enforce_limit("finder-ratings", str(user.id), limit=60, window_seconds=3600)
    opened = await open_serper(db, user.id)
    if opened is None:
        raise AppError(409, "no_serper", "Add a Serper key in Settings to see Google ratings.")
    places = list(await db.scalars(select(Place).where(Place.id.in_(data.place_ids))))
    try:
        found = await rate_places(db, *opened, user.country, places, area.name)
    except ToolFailure as failure:
        text = (
            "Serper refused your key. Check it in Settings."
            if failure.refused
            else "Google ratings did not load. Try again in a minute."
        )
        raise AppError(503, "ratings_failed", text) from None
    return RatingsOut(found=found, total=len(places))


@router.post("/leads", status_code=201)
async def save_place(data: FinderSave, user: CurrentUser, db: Db) -> LeadOut:
    place = await db.get(Place, data.place_id)
    area = await _get_area(db, data.area_id)
    if place is None or data.trade not in {ALL_TRADES, *place.trades}:
        raise not_found("This business")
    trade = place.trades[0] if data.trade == ALL_TRADES else data.trade
    # Leads are businesses that need a website. The first message says they have none, so it has to be true.
    await enforce_limit("finder-save", str(user.id), limit=120, window_seconds=3600)
    searched = await verify_place(db, user.id, user.country, place, area.name)
    if place.site_state == SiteState.WORKING:
        host = (urlsplit(place.website or "").hostname or "").removeprefix("www.")
        raise AppError(409, "has_website", f"{place.name} has a working website, {host}, so it is not a lead.")
    if place.site_state == SiteState.UNCHECKED:
        raise AppError(503, "unavailable", "Could not check for a website. Try again in a minute.")
    nearby = (
        await top_nearby(db, user.id, user.country, place, TRADES[trade].search, area.name) if place.rated_at else []
    )
    broken = place.site_state in {SiteState.BROKEN, SiteState.PARKED, SiteState.INSECURE}
    lead = Lead(
        user_id=user.id,
        source=LeadSource.FINDER.value,
        place_id=place.id,
        business_name=place.name,
        niche=TRADES[trade].niche.value,
        sector=TRADES[trade].sector,
        area=area.name[:60],
        # A landline cannot be on WhatsApp, so it is kept in the notes instead.
        phone=place.phone if place.is_mobile else None,
        email=place.email,
        instagram_handle=place.instagram_handle,
        facebook_url=place.facebook_url,
        existing_url=place.website if broken else None,
        opportunity=(Opportunity.BROKEN_WEBSITE if broken else Opportunity.NO_WEBSITE).value,
        currency=user.currency,
        # Google was searched and showed no working website, so the person does not have to look again.
        verification_checks={"no_site": True} if searched else {},
        site_checked_at=place.site_checked_at,
        website_status=status_of(place.site_state).value,
        rating=place.rating,
        reviews=place.reviews,
        rated_at=place.rated_at,
        nearby=nearby,
        notes="\n".join(
            line
            for line in (
                f"Address: {place.address}" if place.address else "",
                f"Landline: +{place.phone}" if place.phone and not place.is_mobile else "",
            )
            if line
        ),
    )
    return LeadOut.model_validate(await add_lead(db, lead))


@router.get("/saved")
async def list_saved_searches(user: CurrentUser, db: Db) -> list[SavedSearchOut]:
    rows = await db.execute(
        select(SavedSearch, Area)
        .join(Area, Area.id == SavedSearch.area_id)
        .where(SavedSearch.user_id == user.id)
        .order_by(SavedSearch.created_at.desc())
    )
    return [_saved_out(saved, area) for saved, area in rows]


def _saved_out(saved: SavedSearch, area: Area) -> SavedSearchOut:
    return SavedSearchOut(
        id=saved.id,
        trade=saved.trade,
        bucket=saved.bucket,
        area=AreaOut.model_validate(area),
    )


@router.post("/saved", status_code=201)
async def save_search(data: SavedSearchIn, user: CurrentUser, db: Db) -> list[SavedSearchOut]:
    await _get_area(db, data.area_id)
    total = await db.scalar(select(func.count()).select_from(SavedSearch).where(SavedSearch.user_id == user.id)) or 0
    if total >= _MAX_SAVED_SEARCHES:
        raise AppError(409, "too_many", f"You can save {_MAX_SAVED_SEARCHES} searches. Remove one first.")
    await db.execute(insert(SavedSearch).values(user_id=user.id, **data.model_dump()).on_conflict_do_nothing())
    await db.commit()
    return await list_saved_searches(user, db)


@router.delete("/saved/{search_id}", status_code=204)
async def remove_saved_search(search_id: uuid.UUID, user: CurrentUser, db: Db) -> None:
    saved = await db.scalar(select(SavedSearch).where(SavedSearch.id == search_id, SavedSearch.user_id == user.id))
    if saved is None:
        raise not_found("This search")
    await db.delete(saved)
    await db.commit()
