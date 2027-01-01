import socket
import uuid
from dataclasses import replace
from typing import Any

import httpx
import pytest
from httpx import AsyncClient

from app.core.db import worker_session
from app.models import Area, Place, ServiceKey, SiteState
from app.services.finder import areas, overture, search, sites, verify
from app.services.research.tools import ToolFailure
from app.worker import tasks
from tests.conftest import add_lead


def dataset_row(**changes: Any) -> tuple[Any, ...]:
    row = {
        "id": "p1", "name": " Royal  Hall ", "basic": "event_venue", "primary": "party_and_event_planning",
        "alternates": None, "phones": ["+2341234567", "+2348030000014"], "websites": None,
        "socials": ["https://www.facebook.com/123"], "emails": ["Hi@Royal.example"], "street": "1 Lagos Rd",
        "locality": "Ikorodu", "confidence": 0.9, "lon": 3.5, "lat": 6.6, **changes,
    }  # fmt: skip
    return tuple(row.values())


def read(**changes: Any) -> overture.FoundPlace | None:
    return overture._to_place(dataset_row(**changes), "NG")


def test_records_are_cleaned() -> None:
    place = read()
    assert place is not None
    assert (place.name, place.phone, place.is_mobile, place.email) == (
        "Royal Hall",
        "2348030000014",
        True,
        "hi@royal.example",
    )
    assert (
        place.trades == ["event_centres"] and place.site_state == "unchecked" and place.address == "1 Lagos Rd, Ikorodu"
    )


@pytest.mark.parametrize(
    ("websites", "state"),
    [
        (["https://www.instagram.com/royal"], "social"),
        (["http://linktr.ee/royal"], "social"),
        (["https://g.page/royal"], "social"),
        (["https://royalhall.example"], "unchecked"),
        (["https://notfacebook.com"], "unchecked"),
        (["javascript:alert(1)"], "social"),
        (["http://gmail.com/"], "social"),
        (["http://gmail.com/royal@gmail.com"], "social"),
        (["http://royal@yahoo.com"], "social"),
        (["https://tr.ee/royal"], "social"),
        (["https://www.cac.gov.ng/"], "social"),
    ],
)
def test_social_pages_do_not_count_as_a_website(websites: list[str], state: str) -> None:
    place = read(websites=websites, emails=None)
    assert place is not None and place.site_state == state


@pytest.mark.parametrize(
    ("email", "site"),
    [
        ("info@royalhall.ng", "http://royalhall.ng/"),
        ("royal@gmail.com", None),
        ("royal@yahoo.co.uk", None),
        ("royal@email.com", None),
        (None, None),
    ],
)
def test_an_email_can_point_to_a_website(email: str | None, site: str | None) -> None:
    place = read(emails=[email] if email else None)
    assert place is not None and overture.site_from_email(place.email) == site
    assert (place.website, place.site_state) == (None, "unchecked" if site else "social")


def test_records_nobody_can_use_are_dropped() -> None:
    assert read(phones=None, socials=None, emails=None) is None
    assert read(basic="church", primary="religious_organization") is None
    places = [read(), read(id="p2", confidence=0.95), read(id="p3", name="Other")]
    kept = list(overture._without_repeats(place for place in places if place))
    assert sorted(place.id for place in kept) == ["p2", "p3"]


@pytest.mark.parametrize(
    "address",
    ["127.0.0.1", "10.0.0.5", "169.254.169.254", "192.168.1.1", "::1", "fd00::1", "::ffff:127.0.0.1", "0.0.0.0"],
)
def test_checks_never_reach_private_addresses(monkeypatch: pytest.MonkeyPatch, address: str) -> None:
    family = socket.AF_INET6 if ":" in address else socket.AF_INET
    answers = [(socket.AF_INET, 1, 6, "", ("93.184.216.34", 80)), (family, 1, 6, "", (address, 80))]
    monkeypatch.setattr(socket, "getaddrinfo", lambda *_, **__: answers)
    with pytest.raises(sites.UnsafeAddressError):
        sites.public_address("sneaky.example", 80)


def serve(monkeypatch: pytest.MonkeyPatch, pages: dict[str, httpx.Response | Exception]) -> list[str]:
    """Answer requests from a table keyed by the address the check meant to visit."""
    seen: list[str] = []

    def handle(request: httpx.Request) -> httpx.Response:
        assert request.url.host == "93.184.216.34", "the request must go to the address that was checked"
        url = f"{request.url.scheme}://{request.headers['host']}{request.url.path}"
        seen.append(url)
        answer = pages.get(url, httpx.ConnectError("refused"))
        if isinstance(answer, Exception):
            raise answer
        return answer

    real = httpx.Client
    monkeypatch.setattr(sites, "public_address", lambda host, port: _public(host))
    monkeypatch.setattr(sites.httpx, "Client", lambda **_: real(transport=httpx.MockTransport(handle)))
    return seen


def _public(host: str) -> str:
    if host.startswith("internal"):
        raise sites.UnsafeAddressError(host)
    return "93.184.216.34"


def page(status: int = 200, text: str = "<h1>Welcome</h1>", **headers: str) -> httpx.Response:
    return httpx.Response(status, text=text, headers=headers)


@pytest.mark.parametrize(
    ("pages", "state"),
    [
        ({"https://a.example/": page()}, SiteState.WORKING),
        ({"https://a.example/": page(403)}, SiteState.WORKING),
        ({"https://a.example/": page(404)}, SiteState.BROKEN),
        ({"https://a.example/": page(503)}, SiteState.BROKEN),
        ({"https://a.example/": page(text="This domain is for sale")}, SiteState.BROKEN),
        ({"http://a.example/": page()}, SiteState.INSECURE),
        ({}, SiteState.BROKEN),
        (
            {"https://a.example/": page(302, location="https://b.example/x"), "https://b.example/x": page()},
            SiteState.WORKING,
        ),
        ({"https://a.example/": page(302, location="http://internal.example/")}, SiteState.BROKEN),
        ({"https://a.example/": page(302, location="https://a.example/")}, SiteState.BROKEN),
        ({"https://a.example/": page(302, location="ftp://a.example/")}, SiteState.BROKEN),
    ],
)
def test_site_states(monkeypatch: pytest.MonkeyPatch, pages: dict[str, Any], state: SiteState) -> None:
    seen = serve(monkeypatch, pages)
    assert sites.check_site("http://a.example/") is state
    assert not any("internal" in url for url in seen)


@pytest.fixture(autouse=True)
def _no_guesses(monkeypatch: pytest.MonkeyPatch) -> None:
    """Names are not tried as addresses, except in the tests about that."""
    monkeypatch.setattr(search, "guess_website", lambda *_: None)


@pytest.fixture
def ikorodu(monkeypatch: pytest.MonkeyPatch) -> uuid.UUID:
    """An area that loads three businesses: one without a website, one broken, one working."""
    rows = [
        read(emails=["royal@gmail.com"]),
        read(id="p2", name="Broken Hall", phones=["08030000015"], websites=["https://broken.example"]),
        read(id="p3", name="Working Hall", phones=["08030000016"], websites=["https://working.example"]),
        read(id="p4", name="Far Hall", phones=["08030000017"], lon=9.0),
    ]
    monkeypatch.setattr(tasks, "read_places", lambda _: [row for row in rows if row])
    monkeypatch.setattr(tasks, "network_works", lambda: True)
    states = {"https://broken.example": SiteState.BROKEN, "https://working.example": SiteState.WORKING}
    monkeypatch.setattr(search, "check_site", lambda url: states.get(url, SiteState.BROKEN))
    with worker_session() as db:
        area = Area(osm_key="relation/1", name="Ikorodu", label="Ikorodu, Lagos", country="NG",
                    west=3.4, south=6.5, east=3.6, north=6.7)  # fmt: skip
        db.add(area)
        db.commit()
        return area.id


async def test_search_save_and_dedupe(ada: AsyncClient, ben: AsyncClient, ikorodu: uuid.UUID) -> None:
    assert (await ada.post(f"/finder/areas/{ikorodu}/load")).status_code == 200
    assert (await ada.get(f"/finder/areas/{ikorodu}")).json()["status"] == "READY"
    params = {"area_id": str(ikorodu), "trade": "event_centres"}

    found = (await ada.get("/finder/places", params=params)).json()
    assert [item["name"] for item in found["items"]] == ["Royal Hall"]
    assert found["counts"] == {"no_website": 1, "broken_website": 0, "has_website": 2} and found["checking"] == 3
    assert (await ada.post("/finder/sites/check", params=params)).status_code == 202
    found = (await ada.get("/finder/places", params={**params, "bucket": "broken_website"})).json()
    assert found["counts"] == {"no_website": 1, "broken_website": 1, "has_website": 1} and found["checking"] == 0

    body = {"place_id": "p2", "trade": "event_centres", "area_id": str(ikorodu)}
    lead = (await ada.post("/finder/leads", json=body)).json()
    assert (lead["opportunity"], lead["existing_url"], lead["source"]) == (
        "broken_website",
        "https://broken.example",
        "finder",
    )
    assert lead["area"] == "Ikorodu" and lead["verification_checks"]["no_site"] is False
    assert (await ada.post("/finder/leads", json=body)).status_code == 409
    again = (await ada.get("/finder/places", params={**params, "bucket": "broken_website"})).json()
    assert again["items"][0]["lead_id"] == lead["id"]
    others = (await ben.get("/finder/places", params={**params, "bucket": "broken_website"})).json()
    assert others["items"][0]["lead_id"] is None

    # Loading again keeps what the website check found.
    with worker_session() as db:
        db.get_one(Area, ikorodu).status = "FAILED"
        db.commit()
    await ada.post(f"/finder/areas/{ikorodu}/load")
    with worker_session() as db:
        assert db.get_one(Place, "p2").site_state == "broken"


async def test_a_business_with_a_website_cannot_be_saved(ada: AsyncClient, ikorodu: uuid.UUID) -> None:
    await ada.post(f"/finder/areas/{ikorodu}/load")
    body = {"place_id": "p3", "trade": "event_centres", "area_id": str(ikorodu)}
    answer = await ada.post("/finder/leads", json=body)
    assert answer.status_code == 409 and "has a working website, working.example" in answer.text
    with worker_session() as db:
        assert db.get_one(Place, "p3").site_state == "working"


PAGE = "<title>Domino's Pizza | Order online</title> <p>Find us in Lagos</p>"
DOMINOS = search.Business(
    "Domino's Pizza Ikorodu", "2349088889999", "hi@dominos.example", "78 Oba Sekumade Rd, Ikorodu"
)


@pytest.mark.parametrize(
    ("url", "page", "theirs"),
    [
        ("https://a.example/", "<p>Call 0908 888 9999</p>", True),
        ("https://a.example/", "<p>HI@Dominos.example</p>", True),
        ("https://dominos.ng/", PAGE, True),
        ("https://dominos.com/", PAGE, False),
        ("https://dominos.com/", PAGE.replace("Lagos", "Ikorodu"), True),
        ("https://pizza.ng/", "<title>Best Pizza Ikorodu</title>", False),
        ("https://dominos.ng/", "<p>Domino's Pizza</p>", False),
    ],
)
def test_what_counts_as_their_page(url: str, page: str, theirs: bool) -> None:
    assert search.is_theirs(DOMINOS, url, page) is theirs


def test_names_become_likely_addresses() -> None:
    assert "dominos.ng" in search.likely_hosts("Domino's Pizza Ikorodu")
    assert "wesmonthotel.com" in search.likely_hosts("Wesmont Hotels and Suites")
    assert not search.same_name("Property Centre Nigeria", "Nigeria Property Centre")


@pytest.mark.parametrize("answer", [{"Status": 2}, {"Status": 0, "Answer": [{"type": 5}]}, {"Status": 3}])
def test_missing_names(answer: dict[str, Any]) -> None:
    with httpx.Client(transport=httpx.MockTransport(lambda _: httpx.Response(200, json=answer))) as client:
        assert search._exists(client, "a.example") is False


def test_a_failed_lookup_is_not_an_answer() -> None:
    with (
        httpx.Client(transport=httpx.MockTransport(lambda _: httpx.Response(503))) as client,
        pytest.raises(search.SearchUnavailableError),
    ):
        search._exists(client, "a.example")


async def test_a_search_that_fails_leaves_the_business_unchecked(
    ada: AsyncClient, ikorodu: uuid.UUID, monkeypatch: pytest.MonkeyPatch
) -> None:
    def fail(*_: Any) -> None:
        raise search.SearchUnavailableError

    monkeypatch.setattr(search, "guess_website", fail)
    params = {"area_id": str(ikorodu), "trade": "event_centres"}
    await ada.post(f"/finder/areas/{ikorodu}/load")
    await ada.post("/finder/sites/check", params=params)
    # The listed site that works needs no search. The other two are not settled.
    assert (await ada.get("/finder/places", params=params)).json()["checking"] == 2


class Google:
    def __init__(self, monkeypatch: pytest.MonkeyPatch) -> None:
        self.answer: dict[str, Any] | Exception = {}
        self.queries: list[str] = []
        self.pages = {"royalhall.example": ("https://royalhall.example/", "Call 0803 000 0014")}
        monkeypatch.setattr(verify, "search_google", self.search)
        monkeypatch.setattr(verify, "open_tool_key", lambda _: None)
        monkeypatch.setattr(verify, "check_site", lambda _: SiteState.WORKING)
        monkeypatch.setattr(search, "read_site", self.pages.get)

    async def search(self, _tool: Any, _key: Any, query: str, _country: str) -> dict[str, Any]:
        self.queries.append(query)
        if isinstance(self.answer, Exception):
            raise self.answer
        return self.answer


async def add_serper_key(client: AsyncClient) -> None:
    user_id = uuid.UUID((await client.get("/me")).json()["id"])
    with worker_session(user_id) as db:
        db.add(ServiceKey(user_id=user_id, tool="serper", key_data=b"", key_nonce=b"", key_version=1, key_hint="1234",
                          credits_left=100))  # fmt: skip
        db.commit()


@pytest.mark.parametrize(
    ("answer", "status", "ticked"),
    [
        ({"organic": [{"link": "https://royalhall.example/about", "title": "Royal"}]}, 409, None),
        ({"knowledgeGraph": {"title": "Royal Hall Ikorodu", "website": "https://new.example/"}}, 201, True),
        ({"organic": [{"link": "https://directory.example/royal-hall", "title": "Royal Hall"}]}, 201, True),
        ({"organic": [{"link": "https://facebook.com/royalhall", "title": "Royal Hall"}]}, 201, True),
        ({}, 201, True),
        (ToolFailure(refused=False), 201, False),
        (ToolFailure(refused=True), 201, False),
    ],
)
async def test_google_has_the_last_word(
    ada: AsyncClient, ikorodu: uuid.UUID, monkeypatch: pytest.MonkeyPatch, answer: Any, status: int, ticked: bool | None
) -> None:
    google = Google(monkeypatch)
    google.answer = answer
    await add_serper_key(ada)
    await ada.post(f"/finder/areas/{ikorodu}/load")
    body = {"place_id": "p1", "trade": "event_centres", "area_id": str(ikorodu)}
    saved = await ada.post("/finder/leads", json=body)
    assert saved.status_code == status
    assert google.queries[0] == "Royal Hall Ikorodu"
    if ticked is not None:
        assert saved.json()["verification_checks"]["no_site"] is ticked
    if ticked:
        # The answer is remembered, so a second save costs no credits.
        before = len(google.queries)
        await ada.post("/finder/leads", json=body)
        assert before == 2 and len(google.queries) == before


def test_googles_box_about_the_business_is_trusted(monkeypatch: pytest.MonkeyPatch) -> None:
    Google(monkeypatch)
    box = {"title": "Domino's Pizza", "website": "https://dominos.example/ng"}
    assert verify._pick(DOMINOS, [{"knowledgeGraph": box}]) == (SiteState.WORKING, "https://dominos.example/ng")
    assert verify._pick(DOMINOS, [{"knowledgeGraph": {**box, "title": "Pizza Hut"}}]) is None


async def test_leads_added_by_hand_are_checked_too(
    ada: AsyncClient, ben: AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    google = Google(monkeypatch)
    monkeypatch.setattr(search, "check_site", lambda _: SiteState.BROKEN)
    await add_serper_key(ada)
    lead = await add_lead(ada, business_name="Royal Hall", area="Ikorodu", phone="08030000014")
    path = f"/leads/{lead['id']}"
    assert lead["site_checked_at"] is None
    assert (await ben.post(f"{path}/website")).status_code == 404

    clear = (await ada.post(f"{path}/website")).json()
    assert clear["site_checked_at"] and clear["found_website"] is None and clear["verification_checks"]["no_site"]

    google.answer = {"organic": [{"link": "https://royalhall.example/about", "title": "Royal"}]}
    found = (await ada.post(f"{path}/website")).json()
    assert found["found_website"] == "https://royalhall.example/" and not found["verification_checks"]["no_site"]

    # New details make the old answer worthless.
    changed = (await ada.patch(path, json={"business_name": "Royal Hall Two"})).json()
    assert changed["site_checked_at"] is None and changed["found_website"] is None


async def test_a_lead_search_that_fails_says_nothing(ada: AsyncClient, monkeypatch: pytest.MonkeyPatch) -> None:
    def fail(*_: Any) -> None:
        raise search.SearchUnavailableError

    monkeypatch.setattr(search, "guess_website", fail)
    monkeypatch.setattr(search, "check_site", lambda _: SiteState.BROKEN)
    lead = await add_lead(ada)
    assert (await ada.post(f"/leads/{lead['id']}/website")).status_code == 503
    assert (await ada.get(f"/leads/{lead['id']}")).json()["site_checked_at"] is None


async def test_without_a_key_the_person_still_confirms(ada: AsyncClient, ikorodu: uuid.UUID) -> None:
    await ada.post(f"/finder/areas/{ikorodu}/load")
    body = {"place_id": "p1", "trade": "event_centres", "area_id": str(ikorodu)}
    assert (await ada.post("/finder/leads", json=body)).json()["verification_checks"]["no_site"] is False


async def test_websites_behind_emails_are_found(
    ada: AsyncClient, ikorodu: uuid.UUID, monkeypatch: pytest.MonkeyPatch
) -> None:
    rows = [
        read(id="m1", name="Hidden Site", phones=["08030000021"], emails=["hi@hidden.example"]),
        read(id="m2", name="Mail Only", phones=["08030000022"], emails=["hi@mailonly.example"]),
        read(id="m3", name="No Pages", phones=["08030000023"], emails=["hi@nopages.example"], socials=None),
    ]
    monkeypatch.setattr(tasks, "read_places", lambda _: [row for row in rows if row])
    monkeypatch.setattr(
        search, "check_site", lambda url: SiteState.WORKING if url == "http://hidden.example/" else SiteState.BROKEN
    )
    # A record loaded before emails were looked at is checked after the next load.
    with worker_session() as db:
        tasks._save_places(db, [replace(row, site_state="social") for row in rows if row])
    params = {"area_id": str(ikorodu), "trade": "event_centres"}
    await ada.post(f"/finder/areas/{ikorodu}/load")
    assert (await ada.get("/finder/places", params=params)).json()["checking"] == 3
    await ada.post("/finder/sites/check", params=params)
    found = (await ada.get("/finder/places", params=params)).json()
    assert found["counts"] == {"no_website": 2, "broken_website": 0, "has_website": 1}
    with worker_session() as db:
        states = {
            key: (db.get_one(Place, key).site_state, db.get_one(Place, key).website) for key in ("m1", "m2", "m3")
        }
    assert states == {"m1": ("working", "http://hidden.example/"), "m2": ("social", None), "m3": ("none", None)}


async def test_all_kinds_are_searched_checked_and_saved_together(
    ada: AsyncClient, ikorodu: uuid.UUID, monkeypatch: pytest.MonkeyPatch
) -> None:
    kinds = {"h1": ("hotel", "hotel"), "s1": ("beauty_salon", "beauty_salon"), "e1": ("event_venue", "event_venue")}
    rows = [
        read(id=key, name=key, phones=[f"0803000003{n}"], basic=basic, primary=primary,
             emails=None, websites=[f"https://{key}.example"] if key != "h1" else None)
        for n, (key, (basic, primary)) in enumerate(kinds.items())
    ]  # fmt: skip
    monkeypatch.setattr(tasks, "read_places", lambda _: [row for row in rows if row])
    monkeypatch.setattr(search, "check_site", lambda _: SiteState.BROKEN)
    # More websites than one job takes are finished by the jobs after it.
    monkeypatch.setattr(tasks, "_MAX_SITES", 1)
    await ada.post(f"/finder/areas/{ikorodu}/load")
    params = {"area_id": str(ikorodu), "trade": "all"}
    await ada.post("/finder/sites/check", params=params)
    found = (await ada.get("/finder/places", params=params)).json()
    assert found["counts"] == {"no_website": 1, "broken_website": 2, "has_website": 0} and found["checking"] == 0
    assert found["items"][0]["trades"] == ["hotels"]

    body = {"place_id": "h1", "trade": "all", "area_id": str(ikorodu)}
    assert (await ada.post("/finder/leads", json=body)).json()["niche"] == "hotel_shortlet"
    saved = await ada.post("/finder/saved", json={"area_id": str(ikorodu), "trade": "all", "bucket": "no_website"})
    assert saved.status_code == 201 and saved.json()[0]["trade"] == "all"
    assert (await ada.get("/finder/places", params={**params, "trade": "circus"})).status_code == 422


async def test_a_failed_load_can_be_tried_again(
    ada: AsyncClient, ikorodu: uuid.UUID, monkeypatch: pytest.MonkeyPatch
) -> None:
    def fail(_: Area) -> list[overture.FoundPlace]:
        raise httpx.ConnectError("down")

    monkeypatch.setattr(tasks, "read_places", fail)
    await ada.post(f"/finder/areas/{ikorodu}/load")
    assert (await ada.get(f"/finder/areas/{ikorodu}")).json()["status"] == "FAILED"
    monkeypatch.setattr(tasks, "read_places", lambda _: [])
    await ada.post(f"/finder/areas/{ikorodu}/load")
    assert (await ada.get(f"/finder/areas/{ikorodu}")).json()["status"] == "READY"


async def test_area_lookup_is_kept_and_skips_shops(ada: AsyncClient, monkeypatch: pytest.MonkeyPatch) -> None:
    calls = 0

    def answer(request: httpx.Request) -> httpx.Response:
        nonlocal calls
        calls += 1
        assert request.url.params["countrycodes"] == "ng" and "FirstLook" in request.headers["user-agent"]
        box = ["6.5243", "6.6854", "3.4343", "3.7046"]
        area = {"category": "boundary", "osm_type": "relation", "osm_id": 7, "display_name": "Ikorodu, Lagos, Nigeria",
                "boundingbox": box, "lat": "6.6191", "lon": "3.5041"}  # fmt: skip
        return httpx.Response(200, json=[{**area, "category": "amenity", "osm_id": 8}, area])

    real = httpx.AsyncClient
    monkeypatch.setattr(areas.httpx, "AsyncClient", lambda **kw: real(**kw, transport=httpx.MockTransport(answer)))
    for query in ("Ikorodu", " ikorodu "):
        found = (await ada.get("/finder/areas", params={"q": query})).json()
        assert [item["name"] for item in found] == ["Ikorodu"]
    assert calls == 1
    with worker_session() as db:
        area = db.get_one(Area, uuid.UUID(found[0]["id"]))
        assert area.east - area.west <= 0.181 and area.west < 3.5041 < area.east


async def test_saved_searches_belong_to_one_person(ada: AsyncClient, ben: AsyncClient, ikorodu: uuid.UUID) -> None:
    body = {"area_id": str(ikorodu), "trade": "hotels", "bucket": "no_website"}
    assert len((await ada.post("/finder/saved", json=body)).json()) == 1
    saved = (await ada.post("/finder/saved", json=body)).json()
    assert len(saved) == 1 and saved[0]["area"]["name"] == "Ikorodu"
    assert (await ben.get("/finder/saved")).json() == []
    assert (await ben.delete(f"/finder/saved/{saved[0]['id']}")).status_code == 404
    assert (await ada.delete(f"/finder/saved/{saved[0]['id']}")).status_code == 204


def test_website_checks_do_not_hold_up_sign_in_emails() -> None:
    router = tasks.celery_app.amqp.router
    queues = {name: router.route({}, f"firstlook.{name}")["queue"].name for name in ("check_sites", "send_login_link")}
    assert queues == {"check_sites": "websites", "send_login_link": "celery"}
