from datetime import UTC, datetime, timedelta

import pytest
from httpx import AsyncClient

from app.models import Sector
from app.services.finder.trades import SECTOR_SEARCHES, TRADES, trades_for
from app.services.sectors import SECTORS, parse_sector
from tests.conftest import add_lead, lead_body


def test_every_sector_is_complete_and_can_be_searched() -> None:
    assert set(SECTORS) == set(Sector) == set(SECTOR_SEARCHES)
    assert all(trade.niche is SECTORS[trade.sector].niche for trade in TRADES.values() if trade.sector)
    words = [word for info in SECTORS.values() for word in info.words]
    assert len(words) == len(set(words)), "one word cannot mean two sectors"


@pytest.mark.parametrize(
    ("raw", "sector"),
    [
        ("construction", "construction"),
        ("Quarry/Mining/Aggregates", "quarry"),
        ("Law Firms", "law_firm"),
        ("Real Estate", "real_estate"),
        ("logistics/haulage", "logistics"),
        ("Clinics/Dental", "clinic"),
        ("private schools", "private_school"),
        ("Event Centres", "event_centre"),
        ("Hotels/Short-lets", "hotel_shortlet"),
        ("auto dealers/workshops", "auto"),
        ("Solar & Energy", "solar"),
        ("manufacturing", "manufacturing"),
        ("salon", None),
        ("", None),
    ],
)
def test_sectors_are_read_from_files(raw: str, sector: str | None) -> None:
    assert parse_sector(raw) == sector


@pytest.mark.parametrize(
    ("category", "trade"),
    [("b2b_mining", "quarries"), ("manufacturer", "manufacturing"), ("automotive_repair", "car_dealers"),
     ("energy_company", "solar")],
)  # fmt: skip
def test_open_data_is_sorted_into_the_new_kinds(category: str, trade: str) -> None:
    assert trades_for(category) == [trade]


@pytest.mark.parametrize("sector", list(Sector))
async def test_a_sector_decides_the_type(ada: AsyncClient, sector: Sector) -> None:
    lead = await add_lead(ada, sector=sector.value, niche="travel")
    assert (lead["sector"], lead["niche"]) == (sector.value, SECTORS[sector].niche.value)


@pytest.mark.parametrize("sector", ["bakery", "", 3, ["quarry"], {"a": 1}])
async def test_unknown_sectors_are_refused(ada: AsyncClient, sector: object) -> None:
    response = await ada.post("/leads", json=lead_body(sector=sector))
    assert response.status_code == 422 and "sector" in response.json()["error"]["fields"]


async def test_sector_and_type_stay_in_step(ada: AsyncClient) -> None:
    body = lead_body(sector="quarry")
    del body["niche"]
    lead = (await ada.post("/leads", json=body)).json()
    path = f"/leads/{lead['id']}"
    assert lead["niche"] == "contractor" and lead["website_status"] == "unsure" and lead["call_outcome"] is None
    assert (await ada.patch(path, json={"niche": "contractor"})).json()["sector"] == "quarry"
    moved = (await ada.patch(path, json={"niche": "travel"})).json()
    assert (moved["niche"], moved["sector"]) == ("travel", None)
    assert (await ada.patch(path, json={"sector": "law_firm"})).json()["niche"] == "professional"
    assert (await ada.patch(path, json={"sector": None})).json()["sector"] is None
    assert (await ada.patch(path, json={"sector": "bakery"})).status_code == 422


async def test_a_file_can_name_sectors_and_websites(ada: AsyncClient) -> None:
    rows = [
        {"business_name": "A", "niche": "Quarry", "area": "Yaba", "phone": "08030000021", "website_status": "Dead"},
        {"business_name": "B", "niche": "furniture", "area": "Yaba", "phone": "08030000022"},
    ]
    assert (await ada.post("/leads/import", json={"dry_run": False, "rows": rows})).json()["imported"] == 2
    leads = {item["business_name"]: item for item in (await ada.get("/leads")).json()["items"]}
    first, second = leads["A"], leads["B"]
    assert (first["sector"], first["website_status"], first["opportunity"]) == ("quarry", "dead", "broken_website")
    assert first["site_checked_at"] and second["site_checked_at"] is None
    assert (second["sector"], second["niche"], second["website_status"]) == (None, "furniture", "unsure")

    wrong = [{"business_name": "C", "niche": "bakery", "area": "Yaba", "phone": "08030000023", "website_status": "?"}]
    checked = (await ada.post("/leads/import", json={"dry_run": True, "rows": wrong})).json()
    assert set(checked["rows"][0]["errors"]) == {"niche", "website_status"}


async def test_new_details_make_the_website_unsure_again(ada: AsyncClient) -> None:
    lead = await add_lead(ada, website_status="parked", existing_url="old.example")
    path = f"/leads/{lead['id']}"
    assert lead["website_status"] == "parked" and lead["opportunity"] == "broken_website"
    same = (await ada.patch(path, json={"business_name": "Royal Hall", "website_status": "parked"})).json()
    assert same["website_status"] == "parked"
    assert (await ada.patch(path, json={"business_name": "New Hall"})).json()["website_status"] == "unsure"
    ticked = (await ada.patch(path, json={"verification_checks": {"no_site": True}})).json()
    assert ticked["website_status"] == "none" and ticked["opportunity"] == "no_website"


async def test_leads_are_filtered_for_a_call_session(ada: AsyncClient) -> None:
    async def add(name: str, number: int, **changes: object) -> str:
        return str((await add_lead(ada, business_name=name, phone=f"080300001{number}", **changes))["id"])

    async def names(**params: str) -> set[str]:
        response = await ada.get("/leads", params=params)
        assert response.status_code == 200, response.text
        return {item["business_name"] for item in response.json()["items"]}

    await add("New", 10, sector="quarry", website_status="none")
    missed = await add("Missed", 11, sector="quarry", website_status="dead")
    refused = await add("Refused", 12, sector="law_firm", website_status="parked")
    booked = await add("Booked", 13, sector="law_firm", website_status="live")
    await ada.post(f"/leads/{missed}/calls", json={"outcome": "no_answer"})
    await ada.post(f"/leads/{refused}/calls", json={"outcome": "not_interested"})
    later = (datetime.now(UTC) + timedelta(days=20)).isoformat()
    await ada.post(f"/leads/{booked}/calls", json={"outcome": "call_back", "call_at": later})

    assert await names(sector="quarry") == {"New", "Missed"}
    assert await names(website_status="dead") == {"Missed"}
    assert await names(sector="law_firm", website_status="live") == {"Booked"}
    assert await names(call_status="not_called") == {"New"}
    assert await names(call_status="no_answer") == {"Missed"}
    # A no archives the lead, and this is the one way to ask for those.
    assert await names(call_status="not_interested") == {"Refused"}
    assert await names(follow_up="week") == {"Missed"}
    assert await names(follow_up="later") == {"Booked"}
    assert await names(follow_up="none") == {"New"}
    past = (datetime.now(UTC) - timedelta(hours=1)).isoformat()
    await ada.put(f"/leads/{missed}/follow-up", json={"at": past})
    assert await names(follow_up="due") == {"Missed"}
    for wrong in ({"sector": "x"}, {"website_status": "x"}, {"call_status": "x"}, {"follow_up": "x"}):
        assert (await ada.get("/leads", params=wrong)).status_code == 422
