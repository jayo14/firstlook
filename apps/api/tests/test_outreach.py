import uuid
from datetime import UTC, datetime, timedelta

import pytest
from httpx import AsyncClient
from sqlalchemy import update

from app.core.db import worker_session
from app.models import Lead, PreviewView
from tests.conftest import add_lead, publish_preview


async def contact(client: AsyncClient, lead_id: object, kind: str = "first", channel: str = "whatsapp") -> dict:
    response = await client.post(f"/leads/{lead_id}/pitches", json={"kind": kind, "channel": channel})
    assert response.status_code == 201, response.text
    return response.json()


async def make_due(client: AsyncClient) -> None:
    owner = uuid.UUID((await client.get("/me")).json()["id"])
    with worker_session(owner) as db:
        db.execute(update(Lead).values(follow_up_at=datetime.now(UTC) - timedelta(minutes=1)))
        db.commit()


def moment(value: str) -> datetime:
    return datetime.fromisoformat(value)


def days_from_now(value: str) -> int:
    return round((datetime.fromisoformat(value) - datetime.now(UTC)).total_seconds() / 86400)


async def view(client: AsyncClient, slug: str, view_id: str | None = None, seconds: int = 0) -> int:
    body = {"id": view_id or str(uuid.uuid4()), "seconds": seconds}
    return (await client.post(f"/public/previews/{slug}/views", json=body)).status_code


async def test_follow_ups_run_on_day_three_and_seven_then_stop(ada: AsyncClient) -> None:
    lead_id = (await add_lead(ada))["id"]
    await publish_preview(ada, lead_id)
    first = await contact(ada, lead_id)
    assert (first["follow_up_step"], days_from_now(first["follow_up_at"])) == (1, 3)
    queue = (await ada.get("/follow-ups")).json()
    assert queue["due"] == [] and len(queue["upcoming"]) == 1

    await make_due(ada)
    assert (await ada.get("/dashboard")).json()["follow_ups_due"] == 1
    assert "Did it open well" in (await ada.get(f"/leads/{lead_id}/pitch?kind=follow_up")).json()["message"]
    second = await contact(ada, lead_id, "follow_up")
    assert (second["follow_up_step"], days_from_now(second["follow_up_at"])) == (2, 4)
    assert "I will not keep messaging" in (await ada.get(f"/leads/{lead_id}/pitch?kind=follow_up")).json()["message"]
    third = await contact(ada, lead_id, "follow_up")
    assert third["follow_up_step"] == 3

    replied = (await ada.patch(f"/leads/{lead_id}", json={"status": "REPLIED"})).json()
    assert replied["follow_up_at"] is None
    assert (await contact(ada, lead_id, "follow_up"))["follow_up_at"] is None


async def test_undo_restores_the_reminder_and_the_log(ada: AsyncClient) -> None:
    lead_id = (await add_lead(ada))["id"]
    await publish_preview(ada, lead_id)
    before = (await ada.get(f"/leads/{lead_id}/events")).json()
    first = await contact(ada, lead_id)
    await contact(ada, lead_id, "follow_up", "email")
    undone = (await ada.delete(f"/leads/{lead_id}/pitches/latest")).json()
    assert undone["follow_up_step"] == 1 and moment(undone["follow_up_at"]) == moment(first["follow_up_at"])
    undone = (await ada.delete(f"/leads/{lead_id}/pitches/latest")).json()
    assert undone["status"] == "PREVIEW_READY" and undone["follow_up_at"] is None
    assert (await ada.get(f"/leads/{lead_id}/events")).json() == before


async def test_opening_the_page_moves_the_lead_and_makes_one_notice(ada: AsyncClient, anonymous: AsyncClient) -> None:
    lead_id = (await add_lead(ada))["id"]
    slug = str((await publish_preview(ada, lead_id))["slug"])
    await contact(ada, lead_id)
    assert (await ada.get("/notices")).json() == {"unread": 0, "items": []}

    # The owner looking at their own page is not a visitor.
    assert await view(ada, slug) == 204
    assert (await ada.get("/notices")).json()["unread"] == 0

    first = str(uuid.uuid4())
    assert await view(anonymous, slug, first) == 204
    assert await view(anonymous, slug, first, 40) == 204
    assert await view(anonymous, slug, first, 10) == 204
    assert await view(anonymous, slug) == 204
    notices = (await ada.get("/notices")).json()
    assert notices["unread"] == 1 and notices["items"][0]["business_name"] == "Royal Hall"
    assert (await ada.get(f"/leads/{lead_id}")).json()["status"] == "PREVIEW_VIEWED"
    owner = uuid.UUID((await ada.get("/me")).json()["id"])
    with worker_session(owner) as db:
        assert sorted(row.seconds for row in db.query(PreviewView)) == [0, 40]
    await ada.post("/notices/seen")
    assert (await ada.get("/notices")).json()["unread"] == 0


async def test_a_view_just_before_the_message_does_not_hide_the_next_one(
    ada: AsyncClient, anonymous: AsyncClient
) -> None:
    lead_id = (await add_lead(ada))["id"]
    slug = str((await publish_preview(ada, lead_id))["slug"])
    assert await view(anonymous, slug) == 204
    await ada.post(f"/leads/{lead_id}/pitches", json={"kind": "first", "channel": "whatsapp"})
    assert (await ada.get(f"/leads/{lead_id}")).json()["status"] == "CONTACTED"
    assert await view(anonymous, slug) == 204
    assert (await ada.get(f"/leads/{lead_id}")).json()["status"] == "PREVIEW_VIEWED"


async def test_views_of_missing_or_offline_pages_are_refused(ada: AsyncClient, anonymous: AsyncClient) -> None:
    assert await view(anonymous, "no-such-page") == 404
    lead_id = (await add_lead(ada))["id"]
    slug = str((await publish_preview(ada, lead_id))["slug"])
    await ada.post(f"/leads/{lead_id}/preview/unpublish")
    assert await view(anonymous, slug) == 404
    assert await view(anonymous, slug, "not-a-uuid") == 422


@pytest.mark.parametrize(
    ("opportunity", "expected"),
    [
        ("no_website", "has no working website"),
        ("broken_website", "did not load properly"),
        ("few_reviews", "It has 12 reviews, and the top places nearby have 120 to 1,340."),
    ],
)
async def test_the_message_fits_the_reason(ada: AsyncClient, opportunity: str, expected: str) -> None:
    lead_id = (await add_lead(ada, opportunity=opportunity))["id"]
    preview = (await ada.post(f"/leads/{lead_id}/preview")).json()
    audit = {
        "own": {"rating": 3.9, "reviews": 12},
        "nearby": [{"rating": 4.6, "reviews": 1340}, {"rating": 4.4, "reviews": 120}],
        "checked_on": "2026-12-31",
        "tips": ["Ask happy customers for a review"],
    }
    body = {
        "template_key": preview["template_key"],
        "version": preview["version"],
        "content": {**preview["content"], "audit": audit},
    }
    assert (await ada.put(f"/leads/{lead_id}/preview", json=body)).status_code == 200
    await ada.post(f"/leads/{lead_id}/preview/publish")
    draft = (await ada.get(f"/leads/{lead_id}/pitch?channel=email")).json()
    assert expected in draft["message"] and draft["subject"] == "A website preview for Royal Hall"
    assert "[" not in draft["message"]


async def test_the_page_names_its_maker_until_it_is_handed_over(ada: AsyncClient, anonymous: AsyncClient) -> None:
    await ada.patch("/me", json={"brand_name": "Ada Studio", "contact_email": "hi@ada.example"})
    lead_id = (await add_lead(ada))["id"]
    page = f"/public/previews/{(await publish_preview(ada, lead_id))['slug']}"
    shown = (await anonymous.get(page)).json()["maker"]
    assert shown["name"] == "Ada Studio" and shown["email"] == "hi@ada.example"
    await ada.patch(f"/leads/{lead_id}", json={"status": "DEPOSIT_PAID"})
    assert (await ada.post(f"/leads/{lead_id}/preview/live")).status_code == 200
    assert (await anonymous.get(page)).json()["maker"] is None


async def test_phone_numbers_follow_the_persons_country(ada: AsyncClient) -> None:
    await ada.patch("/me", json={"country": "GH"})
    lead = await add_lead(ada, phone="024 123 4567")
    assert lead["phone"] == "233241234567"
    refused = await ada.patch("/me", json={"country": "GB", "whatsapp_number": "0803 000 0001"})
    assert refused.status_code == 422 and "whatsapp_number" in refused.json()["error"]["fields"]


async def test_a_lead_needs_one_way_to_reach_it(ada: AsyncClient) -> None:
    body = {"business_name": "Quiet Place", "niche": "clinic_spa", "area": "Yaba"}
    assert (await ada.post("/leads", json=body)).status_code == 422
    lead = await add_lead(ada, phone=None, email="Hello@Quiet.example", business_name="Quiet Place")
    assert lead["phone"] is None and lead["email"] == "hello@quiet.example"
    assert (await ada.patch(f"/leads/{lead['id']}", json={"email": None})).status_code == 422
    assert (await ada.patch(f"/leads/{lead['id']}", json={"notes": "Call first"})).status_code == 200


async def test_onboarding_saves_choices_and_needs_a_name(sign_in) -> None:
    new = await sign_in("new@example.com")
    assert (await new.post("/me/onboarded")).status_code == 409
    choices = {
        "display_name": "Tobi", "profile_kind": "agency", "currency": "USD", "channel": "email",
        "trades": ["hotels", "schools", "hotels"], "payment_details": {"payment_link": "paystack.com/pay/tobi"},
    }  # fmt: skip
    saved = (await new.patch("/me", json=choices)).json()
    assert saved["trades"] == ["hotels", "schools"]
    assert saved["payment_details"]["payment_link"] == "https://paystack.com/pay/tobi"
    done = (await new.post("/me/onboarded")).json()
    again = (await new.post("/me/onboarded")).json()
    assert moment(again["onboarded_at"]) == moment(done["onboarded_at"])
    for bad in (
        {"trades": ["banks"]},
        {"currency": "XXX"},
        {"country": "nigeria"},
        {"payment_details": {"payment_link": "http://pay.example"}},
        {"payment_details": {"payment_link": "javascript:alert(1)"}},
    ):
        assert (await new.patch("/me", json=bad)).status_code == 422, bad
