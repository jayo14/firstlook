"""First messages without a link, calls, and scripts written on request."""

import json
from datetime import UTC, datetime, timedelta
from typing import Any

import pytest
from httpx import AsyncClient

from tests.conftest import add_lead, publish_preview
from tests.fake_ai import FakeAi
from tests.test_ai_providers import connect


A, B = "openai/gpt-oss-120b", "qwen/qwen3-32b"


async def draft(client: AsyncClient, lead_id: object, kind: str) -> dict[str, Any]:
    return (await client.get(f"/leads/{lead_id}/pitch?kind={kind}")).json()


async def send(client: AsyncClient, lead_id: object, kind: str) -> dict[str, Any]:
    response = await client.post(f"/leads/{lead_id}/pitches", json={"kind": kind, "channel": "whatsapp"})
    assert response.status_code == 201, response.text
    return response.json()


async def call(client: AsyncClient, lead_id: object, outcome: str, **more: object) -> dict[str, Any]:
    response = await client.post(f"/leads/{lead_id}/calls", json={"outcome": outcome, **more})
    assert response.status_code == 201, response.text
    return response.json()


@pytest.mark.parametrize(
    ("opportunity", "problem"),
    [
        ("no_website", "could not find a website for it"),
        ("broken_website", "website did not open for me"),
        ("few_reviews", "only a few reviews on Google"),
    ],
)
async def test_the_first_message_is_a_problem_and_a_question(ada: AsyncClient, opportunity: str, problem: str) -> None:
    lead_id = (await add_lead(ada, opportunity=opportunity))["id"]
    await publish_preview(ada, lead_id)
    opener = await draft(ada, lead_id, "opener")
    assert problem in opener["message"] and opener["message"].endswith("?")
    assert "http" not in opener["message"] and "[" not in opener["message"] and opener["preview_url"] is None
    assert "Photos collected" not in opener["missing_checks"]


async def test_follow_ups_only_speak_of_what_was_sent(ada: AsyncClient) -> None:
    lead_id = (await add_lead(ada))["id"]
    sent = await send(ada, lead_id, "opener")
    assert (sent["status"], sent["follow_up_step"]) == ("CONTACTED", 1)
    await publish_preview(ada, lead_id)
    follow_up = await draft(ada, lead_id, "follow_up")
    assert follow_up["preview_url"] is None and "preview" not in follow_up["message"]

    await send(ada, lead_id, "first")
    follow_up = await draft(ada, lead_id, "follow_up")
    assert follow_up["preview_url"] in follow_up["message"]
    undone = (await ada.delete(f"/leads/{lead_id}/pitches/latest")).json()
    assert undone["status"] == "CONTACTED" and undone["follow_up_step"] == 1


async def test_calls_decide_what_happens_next(ada: AsyncClient, ben: AsyncClient) -> None:
    lead_id = (await add_lead(ada))["id"]
    assert (await ben.post(f"/leads/{lead_id}/calls", json={"outcome": "no_answer"})).status_code == 404
    assert [lead["id"] for lead in (await ada.get("/dashboard")).json()["to_call"]] == [lead_id]

    for step in (1, 2, 3, 3):
        missed = await call(ada, lead_id, "no_answer")
        assert (missed["status"], missed["follow_up_step"]) == ("CONTACTED", step)
        wait = datetime.fromisoformat(missed["follow_up_at"]) - datetime.now(UTC)
        assert timedelta(hours=23) < wait <= timedelta(days=1)
    home = (await ada.get("/dashboard")).json()
    assert home["to_call"] == [] and home["contacted"] == 1

    when = (datetime.now(UTC) + timedelta(days=2)).isoformat()
    booked = await call(ada, lead_id, "call_back", call_at=when)
    assert booked["status"] == "CALL_BOOKED" and booked["call_at"] and booked["follow_up_at"] is None
    # Good news never moves a lead backwards.
    assert (await call(ada, lead_id, "interested"))["status"] == "CALL_BOOKED"
    assert (await call(ada, lead_id, "not_interested"))["status"] == "ARCHIVED"
    events = (await ada.get(f"/leads/{lead_id}/events")).json()
    assert sum(event["kind"] == "called" for event in events) == 7


def reply(script: str) -> str:
    return json.dumps({"script": script, "listen_for": "Whether they decide alone."})


@pytest.mark.parametrize(
    ("script", "is_used"),
    [
        ("Good day, this is Ada. Do you have 2 minutes to talk about Royal Hall?", True),
        ("That is fine. Your brother is welcome to use the page. It is 150,000 to finish.", True),
        ("You are losing 40 customers a month without a website.", False),
        ("My clients give me five-star reviews. Can we start?", False),
        ("Good day, this is [Your name]. Can we talk?", False),
    ],
)
async def test_scripts_hold_no_invented_facts(ada: AsyncClient, ai: FakeAi, script: str, is_used: bool) -> None:
    lead_id = (await add_lead(ada))["id"]
    await ada.patch(f"/leads/{lead_id}", json={"deal_value": 150000})
    ai.models("api.groq.com", A, B)
    await connect(ada)
    ai.replies.update({A: reply(script), B: reply("Good day. Can we talk?")})
    body = {"way": "call", "situation": "He says his brother builds websites"}
    answer = (await ada.post(f"/leads/{lead_id}/script", json=body)).json()
    assert (answer["script"] == script) is is_used, answer
    assert answer["listen_for"] == "Whether they decide alone." and answer["provider"] == "Groq"


async def test_scripts_need_ai_and_an_own_lead(ada: AsyncClient, ben: AsyncClient) -> None:
    lead_id = (await add_lead(ada))["id"]
    body = {"way": "message", "situation": "They asked who I am"}
    assert (await ada.post(f"/leads/{lead_id}/script", json=body)).status_code == 409
    assert (await ben.post(f"/leads/{lead_id}/script", json=body)).status_code == 404
