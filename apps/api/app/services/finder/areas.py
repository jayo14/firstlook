"""Turn an area someone types, such as "Ikorodu", into a box on the map."""

import asyncio
import logging
import re
import uuid

import httpx
from redis.exceptions import RedisError
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.errors import AppError
from app.core.rate_limit import get_redis
from app.models import Area, AreaQuery

logger = logging.getLogger(__name__)

_LOOKUP_URL = "https://nominatim.openstreetmap.org/search"
_MAX_RESULTS = 5
# Degrees either side of the centre. About 10 km, which is a large search for one person to work through.
_MAX_HALF_SIDE = 0.09
_MIN_HALF_SIDE = 0.02


async def _take_turn() -> None:
    """Nominatim allows one request a second in total, so all instances share one turn."""
    try:
        for _ in range(30):
            if await get_redis().set("finder:lookup-turn", "1", nx=True, px=1100):
                return
            await asyncio.sleep(0.2)
    except RedisError as exc:
        raise AppError(503, "unavailable", "FirstLook is busy. Try again in a minute.") from exc
    raise AppError(503, "unavailable", "Many people are searching right now. Try again in a minute.")


def _box(item: dict[str, object]) -> tuple[float, float, float, float]:
    south, north, west, east = (float(value) for value in item["boundingbox"])  # type: ignore[attr-defined]
    lat, lon = float(item["lat"]), float(item["lon"])  # type: ignore[arg-type]
    half_height = min(max((north - south) / 2, _MIN_HALF_SIDE), _MAX_HALF_SIDE)
    half_width = min(max((east - west) / 2, _MIN_HALF_SIDE), _MAX_HALF_SIDE)
    # A small area keeps its own middle. A large one is searched around its centre point.
    if north - south <= 2 * _MAX_HALF_SIDE and east - west <= 2 * _MAX_HALF_SIDE:
        lat, lon = (south + north) / 2, (west + east) / 2
    return lon - half_width, lat - half_height, lon + half_width, lat + half_height


async def find_areas(db: AsyncSession, text: str, country: str) -> list[Area]:
    key = f"{country}:{re.sub(r'\s+', ' ', text).strip().lower()}"
    known = await db.scalar(select(AreaQuery.area_ids).where(AreaQuery.query == key))
    if known is None:
        known = await _look_up(db, key, text, country)
    rows = {area.id: area for area in await db.scalars(select(Area).where(Area.id.in_(known)))}
    return [rows[area_id] for area_id in known if area_id in rows]


async def _look_up(db: AsyncSession, key: str, text: str, country: str) -> list[uuid.UUID]:
    await _take_turn()
    params = {
        "q": text, "countrycodes": country.lower(), "format": "jsonv2", "limit": "10", "accept-language": "en",
    }  # fmt: skip
    agent = f"FirstLook/1.0 ({get_settings().web_origin})"
    try:
        async with httpx.AsyncClient(timeout=12, headers={"User-Agent": agent}) as client:
            response = await client.get(_LOOKUP_URL, params=params)
            response.raise_for_status()
            found = response.json()
    except (httpx.HTTPError, ValueError) as exc:
        logger.warning("Area lookup failed: %s", type(exc).__name__)
        raise AppError(503, "lookup_failed", "Could not look up that area. Try again in a minute.") from exc

    ids: list[uuid.UUID] = []
    for item in found:
        # Keep towns, districts and suburbs. A shop called "Lekki" is not an area.
        if item.get("category") not in {"boundary", "place"} or len(ids) == _MAX_RESULTS:
            continue
        west, south, east, north = _box(item)
        label = str(item["display_name"])
        area_id = await db.scalar(
            insert(Area)
            .values(
                osm_key=f"{item['osm_type']}/{item['osm_id']}",
                name=label.split(",")[0].strip(),
                label=label,
                country=country,
                west=west,
                south=south,
                east=east,
                north=north,
            )
            .on_conflict_do_update(index_elements=[Area.osm_key], set_={"label": label})
            .returning(Area.id)
        )
        if area_id and area_id not in ids:
            ids.append(area_id)
    await db.execute(insert(AreaQuery).values(query=key, area_ids=ids).on_conflict_do_nothing())
    await db.commit()
    return ids
