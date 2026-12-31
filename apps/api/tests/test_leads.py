import pytest
from httpx import AsyncClient

from app.services.phone import normalise_phone
from tests.conftest import add_lead, lead_body, payment_body, publish_preview


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        ("0803 000 0014", "2348030000014"),
        ("+234 803 000 0014", "2348030000014"),
        ("2348030000014", "2348030000014"),
        ("234-803-000-0014", "2348030000014"),
        ("+44 7911 123456", "447911123456"),
    ],
)
def test_phone_numbers_are_normalised(raw: str, expected: str) -> None:
    assert normalise_phone(raw) == expected


@pytest.mark.parametrize("raw", ["", "abc", "0803 000 02", "0201 000 0021", "080300000145555"])
def test_bad_phone_numbers_are_refused(raw: str) -> None:
    with pytest.raises(ValueError):
        normalise_phone(raw)


async def test_create_cleans_input(ada: AsyncClient) -> None:
    lead = await add_lead(
        ada,
        business_name="  Royal\n Hall\x00 ",
        instagram_handle="https://www.instagram.com/royal.hall/?hl=en",
        existing_url="www.royalhall.example",
    )
    assert lead["business_name"] == "Royal Hall"
    assert lead["instagram_handle"] == "royal.hall"
    assert lead["existing_url"] == "https://www.royalhall.example"
    assert lead["status"] == "FOUND"


@pytest.mark.parametrize(
    "changes",
    [
        {"business_name": "   "},
        {"niche": "bakery"},
        {"existing_url": "javascript:alert(1)"},
        {"existing_url": "javascript://x.com/%0aalert(1)"},
        {"instagram_handle": "not a handle"},
        {"user_id": "00000000-0000-0000-0000-000000000000"},
        {"status": "NEW"},
    ],
)
async def test_bad_leads_are_refused(ada: AsyncClient, changes: dict[str, object]) -> None:
    assert (await ada.post("/leads", json=lead_body(**changes))).status_code == 422


async def test_problems_are_written_for_people(ada: AsyncClient) -> None:
    body = lead_body(business_name=" ", area="x" * 61, niche="bakery", phone="12")
    del body["phone"]
    del body["niche"]
    body["opportunity"] = "none"
    fields = (await ada.post("/leads", json=body)).json()["error"]["fields"]
    assert fields == {
        "business_name": "This cannot be empty.",
        "area": "Use 60 characters or fewer.",
        "niche": "This is required.",
        "opportunity": "Choose one of the options.",
    }


async def test_one_lead_per_phone_for_each_user(ada: AsyncClient, ben: AsyncClient) -> None:
    await add_lead(ada)
    repeat = await ada.post("/leads", json=lead_body(phone="+2348030000014"))
    assert repeat.status_code == 409 and "phone" in repeat.json()["error"]["fields"]
    await add_lead(ben)


async def test_filters_and_counts(ada: AsyncClient) -> None:
    await add_lead(ada, business_name="100% Halls")
    await add_lead(ada, business_name="Mainland Motors", niche="car_property", area="Ikeja", phone="08030000015")
    old = await add_lead(ada, business_name="Old Lead", phone="08030000016")
    await ada.patch(f"/leads/{old['id']}", json={"status": "ARCHIVED"})

    async def names(**params: object) -> list[str]:
        page = (await ada.get("/leads", params=params)).json()
        return sorted(item["business_name"] for item in page["items"])

    assert await names() == ["100% Halls", "Mainland Motors"]
    assert await names(q="%") == ["100% Halls"]
    assert await names(q="_") == []
    assert await names(niche="car_property", area="Ikeja") == ["Mainland Motors"]
    assert await names(status="ARCHIVED") == ["Old Lead"]
    page = (await ada.get("/leads", params={"page_size": 1, "page": 2})).json()
    assert page["total"] == 2 and len(page["items"]) == 1
    assert page["status_counts"]["FOUND"] == 2 and page["status_counts"]["ARCHIVED"] == 1


async def test_people_cannot_reach_each_others_leads(ada: AsyncClient, ben: AsyncClient) -> None:
    lead_id = (await add_lead(ada))["id"]
    await publish_preview(ada, lead_id)
    path = f"/leads/{lead_id}"
    attempts = [
        ben.get(path),
        ben.patch(path, json={"notes": "mine"}),
        ben.delete(path),
        ben.get(f"{path}/photos"),
        ben.get(f"{path}/preview"),
        ben.post(f"{path}/preview"),
        ben.post(f"{path}/preview/publish"),
        ben.post(f"{path}/preview/unpublish"),
        ben.post(f"{path}/preview/live"),
        ben.post(f"{path}/preview/concept"),
        ben.get(f"{path}/pitch"),
        ben.post(f"{path}/pitches", json={"kind": "first", "channel": "whatsapp"}),
        ben.delete(f"{path}/pitches/latest"),
        ben.get(f"{path}/events"),
        ben.put(f"{path}/follow-up", json={"at": None}),
        ben.post(f"{path}/payments", json=payment_body()),
    ]
    for attempt in attempts:
        assert (await attempt).status_code == 404
    assert (await ben.get("/leads")).json()["total"] == 0
    assert (await ben.get("/previews")).json() == []
    assert (await ada.get(path)).json()["notes"] == ""


async def test_pitch_moves_the_lead_and_can_be_undone(ada: AsyncClient) -> None:
    lead_id = (await add_lead(ada))["id"]
    assert (
        await ada.post(f"/leads/{lead_id}/pitches", json={"kind": "first", "channel": "whatsapp"})
    ).status_code == 409
    draft = (await ada.get(f"/leads/{lead_id}/pitch")).json()
    assert draft["preview_url"] is None and len(draft["missing_checks"]) == 4

    preview = await publish_preview(ada, lead_id)
    draft = (await ada.get(f"/leads/{lead_id}/pitch")).json()
    assert preview["url"] in draft["message"] and "Royal Hall" in draft["message"] and "Ada" in draft["message"]
    assert "[" not in draft["message"]

    pitched = (await ada.post(f"/leads/{lead_id}/pitches", json={"kind": "first", "channel": "whatsapp"})).json()
    assert pitched["status"] == "CONTACTED" and pitched["last_pitched_at"]
    undone = (await ada.delete(f"/leads/{lead_id}/pitches/latest")).json()
    assert undone["status"] == "PREVIEW_READY" and undone["last_pitched_at"] is None


async def test_follow_up_never_moves_a_lead_backwards(ada: AsyncClient) -> None:
    lead_id = (await add_lead(ada))["id"]
    await publish_preview(ada, lead_id)
    await ada.patch(f"/leads/{lead_id}", json={"status": "REPLIED"})
    lead = (await ada.post(f"/leads/{lead_id}/pitches", json={"kind": "follow_up", "channel": "whatsapp"})).json()
    assert lead["status"] == "REPLIED"


async def test_own_message_is_used_for_the_first_pitch(ada: AsyncClient) -> None:
    template = "Call [Your name] on [Your number] about [Business name]: [Preview link]"
    assert (await ada.patch("/me", json={"pitch_template": template})).status_code == 200
    lead_id = (await add_lead(ada))["id"]
    url = (await publish_preview(ada, lead_id))["url"]
    first = (await ada.get(f"/leads/{lead_id}/pitch")).json()["message"]
    assert first == f"Call Ada on +2348030000001 about Royal Hall: {url}"
    assert (await ada.get(f"/leads/{lead_id}/pitch?kind=follow_up")).json()["message"] != first
    assert (await ada.patch("/me", json={"pitch_template": None})).json()["pitch_template"] is None


async def test_token_like_business_name_is_not_expanded(ada: AsyncClient) -> None:
    lead_id = (await add_lead(ada, business_name="[Your name] Hall"))["id"]
    await publish_preview(ada, lead_id)
    assert "[Your name] Hall" in (await ada.get(f"/leads/{lead_id}/pitch")).json()["message"]


async def test_import_shows_problems_then_saves(ada: AsyncClient) -> None:
    await add_lead(ada, phone="08030000020")
    rows = [
        {"business_name": "Good Hall", "niche": "Event Centre", "area": "Yaba", "phone": "08030000021"},
        {"business_name": "Short", "niche": "salon", "area": "Yaba", "phone": "0803 000 02"},
        {"business_name": "Same File", "niche": "cars", "area": "Yaba", "phone": "+2348030000021"},
        {"business_name": "Already There", "niche": "food", "area": "Yaba", "phone": "08030000020"},
        {"business_name": "", "niche": "bank", "area": "Yaba", "phone": "08030000022"},
    ]
    checked = (await ada.post("/leads/import", json={"dry_run": True, "rows": rows})).json()
    assert [sorted(row["errors"]) for row in checked["rows"]] == [
        [], ["phone"], ["phone"], ["phone"], ["business_name", "niche"],
    ]  # fmt: skip
    assert "row 1" in checked["rows"][2]["errors"]["phone"]
    assert (await ada.get("/leads")).json()["total"] == 1

    assert (await ada.post("/leads/import", json={"dry_run": False, "rows": rows})).status_code == 409
    assert (await ada.get("/leads")).json()["total"] == 1
    saved = (await ada.post("/leads/import", json={"dry_run": False, "rows": rows[:1]})).json()
    assert saved["imported"] == 1 and (await ada.get("/leads")).json()["total"] == 2


async def test_dashboard_lists_what_to_do_next(ada: AsyncClient) -> None:
    ready = (await add_lead(ada))["id"]
    await publish_preview(ada, ready)
    call = (await add_lead(ada, phone="08030000031", business_name="Caller"))["id"]
    body = {"status": "CALL_BOOKED", "call_at": "2027-01-04T10:00:00Z"}
    assert (await ada.patch(f"/leads/{call}", json=body)).status_code == 200
    board = (await ada.get("/dashboard")).json()
    assert [item["id"] for item in board["ready"]] == [ready]
    assert [item["id"] for item in board["calls"]] == [call]
    assert board["follow_ups_due"] == 0 and board["status_counts"]["PREVIEW_READY"] == 1
