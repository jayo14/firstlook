import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

import pytest
from httpx import AsyncClient

from app.core.db import worker_session
from app.models import Lead, Pitch
from tests.conftest import add_lead

PAST, FUTURE = datetime.now(UTC) - timedelta(hours=2), datetime.now(UTC) + timedelta(days=2)


async def change(client: AsyncClient, lead: dict[str, Any], **values: Any) -> None:
    user_id = uuid.UUID((await client.get("/me")).json()["id"])
    with worker_session(user_id) as db:
        row = db.get_one(Lead, uuid.UUID(lead["id"]))
        for name, value in values.items():
            setattr(row, name, value)
        db.commit()


@pytest.mark.parametrize(
    ("values", "step"),
    [
        ({}, "call"),
        ({"phone": None, "email": "a@b.example"}, "message"),
        ({"found_website": "https://a.example/"}, "check_website"),
        ({"status": "REPLIED"}, "send_preview"),
        ({"status": "CALL_BOOKED"}, "call_back"),
        ({"status": "CALL_BOOKED", "call_at": PAST}, "call_back"),
        ({"status": "CALL_BOOKED", "call_at": FUTURE}, "wait"),
        ({"status": "CONTACTED", "follow_up_at": PAST, "follow_up_step": 1}, "call_again"),
        ({"status": "CONTACTED", "follow_up_at": PAST, "follow_up_step": 1, "last_pitched_at": PAST}, "follow_up"),
        ({"status": "CONTACTED", "follow_up_at": PAST, "follow_up_step": 3, "last_pitched_at": PAST}, "give_up"),
        ({"status": "PREVIEW_VIEWED", "follow_up_at": FUTURE, "follow_up_step": 1}, "wait"),
        ({"status": "CONTACTED"}, "wait"),
        ({"status": "PROPOSAL_SENT"}, "get_deposit"),
        ({"status": "DEPOSIT_PAID"}, "finish"),
        ({"status": "COMPLETED"}, "none"),
    ],
)
async def test_every_lead_has_a_next_step(ada: AsyncClient, values: dict[str, Any], step: str) -> None:
    await change(ada, await add_lead(ada), **values)
    assert (await ada.get("/leads")).json()["items"][0]["next_step"] == step


async def test_the_most_urgent_lead_comes_first(ada: AsyncClient) -> None:
    wait, small, busy, due, replied = [
        await add_lead(ada, business_name=name, phone=f"0803000006{n}")
        for n, name in enumerate(["Wait", "Small", "Busy", "Due", "Replied"])
    ]
    await change(ada, wait, status="CONTACTED", follow_up_at=FUTURE)
    await change(ada, small, reviews=3)
    await change(ada, busy, reviews=300)
    await change(ada, due, status="CONTACTED", follow_up_at=PAST)
    await change(ada, replied, status="REPLIED")
    items = (await ada.get("/leads")).json()["items"]
    assert [item["business_name"] for item in items] == ["Replied", "Due", "Busy", "Small", "Wait"]

    # Once they have seen the preview, the next thing is the price.
    user_id = uuid.UUID((await ada.get("/me")).json()["id"])
    with worker_session(user_id) as db:
        db.add(Pitch(lead_id=uuid.UUID(replied["id"]), user_id=user_id, kind="first", previous_status="FOUND"))
        db.commit()
    assert (await ada.get("/leads")).json()["items"][0]["next_step"] == "send_price"
