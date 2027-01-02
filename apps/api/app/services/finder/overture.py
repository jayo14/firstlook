"""Read businesses from Overture Maps, an open dataset that may be stored and reused.

Data © Overture Maps Foundation and its sources, under CDLA Permissive 2.0 and Apache 2.0.
"""

import logging
import re
from collections.abc import Iterator
from dataclasses import dataclass, field
from typing import Any

import duckdb
import httpx

from app.core.config import get_settings
from app.models import Area, SiteState
from app.services.finder.trades import TRADES, is_public_body, trades_for
from app.services.phone import read_phone

logger = logging.getLogger(__name__)

_CATALOG = "https://stac.overturemaps.org"
_BUCKET = "https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com"
_MIN_CONFIDENCE = 0.4
_EMAIL = re.compile(r"[^@\s]{1,64}@[^@\s]+\.[a-z]{2,}", re.IGNORECASE)
# A page on one of these is not the business's own website.
_NOT_A_WEBSITE = (
    "facebook.com", "fb.com", "fb.me", "instagram.com", "twitter.com", "x.com", "tiktok.com", "youtube.com",
    "linkedin.com", "wa.me", "whatsapp.com", "t.me", "linktr.ee", "beacons.ai", "bio.link", "business.site",
    "google.com", "goo.gl", "g.page", "booking.com", "airbnb.com", "tripadvisor.com", "hotels.ng", "jiji.ng",
    "jumia.com.ng", "wixsite.com/website", "tr.ee", "heygoldie.com", "cac.gov.ng",
)  # fmt: skip
# Free email services. People also type these into the website box by mistake.
_FREE_EMAIL = re.compile(
    r"(gmail|googlemail|yahoo|ymail|rocketmail|hotmail|outlook|live|msn|icloud|aol|mail|email|gmx|zoho|proton|protonmail)"
    r"\.(com|net|me|eu|co\.[a-z]{2}|com\.[a-z]{2}|[a-z]{2})"
)


@dataclass(frozen=True)
class FoundPlace:
    id: str
    name: str
    trades: list[str]
    lon: float
    lat: float
    address: str
    phone: str | None
    is_mobile: bool
    email: str | None
    website: str | None
    facebook_url: str | None
    instagram_handle: str | None
    confidence: float
    site_state: str = field(default=SiteState.NONE.value)


def is_own_website(url: str) -> bool:
    host_and_path = re.sub(r"^https?://(www\.|m\.|web\.)?", "", url.lower())
    host = host_and_path.split("/")[0].split("@")[-1].split(":")[0]
    return not _FREE_EMAIL.fullmatch(host) and not any(
        host_and_path.startswith(name) if "/" in name else host == name or host.endswith(f".{name}")
        for name in _NOT_A_WEBSITE
    )


def site_from_email(email: str | None) -> str | None:
    """The website an address such as info@royalhall.ng suggests. It may not exist, so it must be checked."""
    domain = (email or "").rpartition("@")[2].lower()
    url = f"http://{domain}/"
    return url if domain and is_own_website(url) else None


def _data_files(area: Area) -> list[str]:
    """Pick the few files of the newest release that cover this area."""
    with httpx.Client(timeout=20, transport=httpx.HTTPTransport(retries=3)) as client:
        release = client.get(f"{_CATALOG}/catalog.json").raise_for_status().json()["latest"]
        index = client.get(f"{_CATALOG}/{release}/places/place/collection.json")
        if index.status_code in {404, 410}:
            # Seen on 2027-01-02 for every release. The data was still there, only its index was gone.
            logger.warning("The place index of release %s is gone. Reading all of its files.", release)
            return _all_files(client, release)
        collection = index.raise_for_status().json()
        # The first box covers the whole collection. The rest follow the order of the items.
        boxes = collection["extent"]["spatial"]["bbox"][1:]
        items = [link["href"] for link in collection["links"] if link["rel"] == "item"]
        files = []
        for (west, south, east, north), href in zip(boxes, items, strict=True):
            if area.east < west or area.west > east or area.north < south or area.south > north:
                continue
            files.append(client.get(href).raise_for_status().json()["assets"]["aws"]["href"])
    if not all(url.startswith("https://overturemaps-us-west-2.s3.") and "'" not in url for url in files):
        raise ValueError("The dataset catalogue points somewhere unexpected")
    return files


def _all_files(client: httpx.Client, release: str) -> list[str]:
    """Every place file of a release. Slower, because the area has to be looked up in each of them."""
    if not re.fullmatch(r"[\d.-]+", release):
        raise ValueError("The dataset catalogue names an unexpected release")
    prefix = f"release/{release}/theme=places/type=place/"
    listing = client.get(f"{_BUCKET}/", params={"list-type": "2", "prefix": prefix}).raise_for_status().text
    files = [
        f"{_BUCKET}/{key.replace('=', '%3D')}"
        for key in re.findall(r"<Key>([\w=./-]+\.parquet)</Key>", listing)
        if key.startswith(prefix)
    ]
    if not files:
        raise ValueError("The dataset has no files for this release")
    return files


_QUERY = """
    select id, names.primary, basic_category, taxonomy.primary, taxonomy.alternates,
           phones, websites, socials, emails, addresses[1].freeform, addresses[1].locality,
           confidence, bbox.xmin, bbox.ymin
    from read_parquet($files)
    where bbox.xmin between $west and $east and bbox.ymin between $south and $north
      and names.primary is not null and confidence >= $confidence
      and coalesce(operating_status, 'open') <> 'permanently_closed'
      and (list_contains($categories, taxonomy.primary) or list_contains($categories, basic_category))
"""


def read_places(area: Area) -> list[FoundPlace]:
    settings = get_settings()
    config: dict[str, Any] = {"memory_limit": "400MB", "threads": 4}
    if settings.duckdb_extension_dir:
        config["extension_directory"] = str(settings.duckdb_extension_dir)
    categories = sorted(set().union(*(trade.categories for trade in TRADES.values())))
    with duckdb.connect(config=config) as connection:
        connection.execute("install httpfs; load httpfs; set http_retries = 8; set http_timeout = 15")
        rows = connection.execute(
            _QUERY,
            {
                "files": _data_files(area),
                "west": area.west,
                "east": area.east,
                "south": area.south,
                "north": area.north,
                "confidence": _MIN_CONFIDENCE,
                "categories": categories,
            },
        ).fetchall()
    return list(_without_repeats(place for row in rows if (place := _to_place(row, area.country))))


def _to_place(row: tuple[Any, ...], country: str) -> FoundPlace | None:
    (place_id, name, basic, primary, alternates, phones, websites, socials, emails, street, locality, confidence, lon, lat) = row  # fmt: skip  # noqa: E501
    trades = trades_for(basic, primary) or trades_for(*(alternates or []))
    if not trades or is_public_body(str(name)):
        return None
    numbers = [found for raw in phones or [] if (found := read_phone(str(raw), country))]
    # A number that can be on WhatsApp is worth more than the first one listed.
    phone, is_mobile = max(numbers, key=lambda item: item[1], default=(None, False))
    links = [str(url).strip() for url in [*(websites or []), *(socials or [])] if url]
    website = next((url for url in links if url.startswith(("http://", "https://")) and is_own_website(url)), None)
    facebook = next((url for url in links if re.match(r"https?://(www\.|m\.|web\.)?facebook\.com/\S+$", url)), None)
    instagram = next(
        (match[1] for url in links if (match := re.search(r"instagram\.com/([A-Za-z0-9._]{1,30})/?($|\?)", url))), None
    )
    email = next((str(item).lower() for item in emails or [] if _EMAIL.fullmatch(str(item))), None)
    if not (phone or email or facebook or instagram):
        return None
    state = SiteState.UNCHECKED if website or site_from_email(email) else SiteState.SOCIAL if links else SiteState.NONE
    return FoundPlace(
        id=str(place_id),
        name=" ".join(str(name).split())[:80],
        trades=trades,
        lon=float(lon),
        lat=float(lat),
        address=" ".join(", ".join(part for part in (street, locality) if part).split())[:160],
        phone=phone,
        is_mobile=is_mobile,
        email=email,
        website=website[:500] if website else None,
        facebook_url=facebook[:500] if facebook else None,
        instagram_handle=instagram,
        confidence=float(confidence),
        site_state=state.value,
    )


def _without_repeats(places: Iterator[FoundPlace]) -> Iterator[FoundPlace]:
    """The dataset lists some businesses twice. Keep the entry it is most sure about."""
    seen: set[tuple[str, str]] = set()
    for place in sorted(places, key=lambda item: item.confidence, reverse=True):
        key = (place.name.lower(), place.phone or place.id)
        if key not in seen:
            seen.add(key)
            yield place
