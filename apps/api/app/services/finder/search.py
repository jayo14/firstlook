"""Find the website of a business when the open data lists none.

Likely addresses are made from its name and tried. A page counts as theirs only when it
shows their phone number or email, or carries their name and is about the same area.
"""

import html
import re
import unicodedata
from collections.abc import Iterable
from dataclasses import dataclass
from urllib.parse import urlsplit

import httpx

from app.models import Place, SiteState
from app.services.finder.overture import is_own_website, site_from_email
from app.services.finder.sites import check_site, read_site

_DNS_URL = "https://cloudflare-dns.com/dns-query"
_ENDINGS = (".com", ".com.ng", ".ng")
# Words that do not tell one business from another.
_COMMON = frozenset(
    ["the", "and", "of", "by", "in", "at", "ng", "nigeria", "nigerian", "limited", "ltd", "enterprise",
     "enterprises", "company", "co", "international", "intl", "service", "services", "global", "ventures",
     "group", "plc", "inc"]
)  # fmt: skip
_TOWNS = frozenset(
    ["lagos", "ikorodu", "ikeja", "lekki", "yaba", "surulere", "ajah", "ikoyi", "opebi", "allen", "maryland",
     "ogba", "agege", "alausa", "oregun", "magodo", "ojodu", "berger", "ojota", "abuja", "ibadan",
     "abeokuta", "benin", "enugu", "harcourt"]
)  # fmt: skip
# Words for a kind of business. A match on these alone proves nothing.
_TRADE = frozenset(
    ["hotel", "hotels", "suite", "suites", "lodge", "resort", "apartment", "apartments", "shortlet", "guest",
     "house", "home", "homes", "property", "properties", "realty", "realtor", "realtors", "estate",
     "estates", "real", "agent", "agents", "agency", "restaurant", "restaurants", "lounge", "bar",
     "kitchen", "food", "foods", "cafe", "bakery", "catering", "caterers", "salon", "saloon", "spa",
     "beauty", "hair", "barber", "barbers", "barbershop", "barbing", "nail", "nails", "clinic", "clinics",
     "dental", "medical", "hospital", "centre", "center", "centres", "hall", "halls", "event", "events",
     "place", "garden", "gardens", "auto", "autos", "car", "cars", "motor", "motors", "consult", "consults",
     "consulting", "world", "city", "royal"]
)  # fmt: skip
_UP = frozenset({SiteState.WORKING, SiteState.INSECURE})


class SearchUnavailableError(Exception):
    """The search could not finish, so nobody may say that there is no website."""


@dataclass(frozen=True)
class Business:
    name: str
    phone: str | None
    email: str | None
    address: str

    @classmethod
    def of(cls, place: Place) -> "Business":
        return cls(place.name, place.phone, place.email, place.address)


def _words(text: str) -> list[str]:
    plain = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode().lower()
    return re.findall(r"[a-z0-9]+", plain.replace("&", " and ").replace("'", ""))


def own_words(name: str) -> list[str]:
    return [word for word in _words(name) if word not in _COMMON | _TOWNS]


def likely_hosts(name: str) -> list[str]:
    main = re.split(r"[|(,]| - ", name)[0]
    every, own = _words(main), own_words(main)
    # "Wesmont Hotels and Suites" is often at wesmonthotel.com, so shorter forms are tried too.
    parts = [own[:size] for size in (4, 3, 2)] + ([own[:1]] if own and len(own[0]) >= 6 else [])
    forms = ["".join(words) for words in (every, [word for word in every if word not in _TOWNS], own, *parts)]
    forms += [form.removesuffix("s") for form in forms]
    stems = dict.fromkeys(stem for stem in forms if 5 <= len(stem) <= 40)
    return [stem + ending for stem in stems for ending in _ENDINGS]


def _exists(client: httpx.Client, host: str) -> bool:
    """Ask a public name server, which tells a missing name apart from a lookup that failed."""
    for _ in range(2):
        try:
            query = {"name": host, "type": "A"}
            data = client.get(_DNS_URL, params=query, headers={"Accept": "application/dns-json"}).json()
            # 0 is an answer, 2 means the name is set up badly, and 3 means it does not exist.
            if data["Status"] in {0, 2, 3}:
                return any(item.get("type") == 1 for item in data.get("Answer", []))
        except (httpx.HTTPError, ValueError, KeyError, TypeError):
            continue
    raise SearchUnavailableError(host)


def is_theirs(business: Business, url: str, page: str) -> bool:
    text = html.unescape(page).lower()
    if business.phone and business.phone[-10:] in re.sub(r"[\s().+-]", "", text):
        return True
    if business.email and business.email in text:
        return True
    title = re.search(r"<title[^>]{0,200}>([^<]{1,300})", text)
    if not title or not same_name(business.name, title[1]):
        return False
    here = (set(_words(business.name)) | set(_words(business.address))) & _TOWNS
    return bool(here & set(_words(text))) or (urlsplit(url).hostname or "").endswith(".ng")


def rare_words(name: str) -> list[str]:
    return [word for word in own_words(name) if word not in _TRADE]


def same_name(name: str, other: str) -> bool:
    """Whether the other text holds the words that make this name different from others of its kind."""
    own, rare, there = own_words(name), rare_words(name), "".join(_words(other))
    if not rare:
        return False
    # Two words in a row, such as "wesmont hotel", or one that is long enough to be unusual.
    starts = {"".join(own[:size]).removesuffix("s") for size in range(2, len(own) + 1) if set(own[:size]) & set(rare)}
    return any(len(start) >= 8 and start in there for start in starts) or (len(rare[0]) >= 11 and rare[0] in there)


def first_of_theirs(business: Business, hosts: Iterable[str]) -> str | None:
    for host in hosts:
        found = read_site(host)
        if found and is_own_website(found[0]) and is_theirs(business, *found):
            return f"{urlsplit(found[0]).scheme}://{urlsplit(found[0]).hostname}/"
    return None


def guess_website(client: httpx.Client, business: Business) -> str | None:
    return first_of_theirs(business, [host for host in likely_hosts(business.name) if _exists(client, host)])


def examine(client: httpx.Client, place: Place) -> tuple[SiteState, str | None]:
    """Say whether a business has a website, from its listing, its email and its name.

    Raises SearchUnavailableError when that cannot be said for certain.
    """
    listed = place.website
    state = check_site(listed) if listed else SiteState.NONE
    if state is SiteState.WORKING:
        return state, listed
    for url in (site_from_email(place.email), guess_website(client, Business.of(place))):
        if url and (found := check_site(url)) in _UP:
            return found, url
    if listed:
        return state, listed
    return SiteState.SOCIAL if place.facebook_url or place.instagram_handle else SiteState.NONE, None


def new_client() -> httpx.Client:
    return httpx.Client(timeout=8, trust_env=False)
