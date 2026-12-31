import asyncio
import io

import pytest
from httpx import AsyncClient
from PIL import Image

from app.models import Currency
from app.services.pdf import format_money
from tests.conftest import add_lead, new_client, payment_body

BANK = {"bank_name": "Example Bank", "account_name": "Ada Studio", "account_number": "0123456789"}


async def create(client: AsyncClient, lead_id: object, **changes: object) -> dict:
    response = await client.post(f"/leads/{lead_id}/payments", json=payment_body(**changes))
    assert response.status_code == 201, response.text
    return response.json()


async def move(client: AsyncClient, payment_id: str, status: str):
    return await client.post(f"/payments/{payment_id}/status", json={"status": status})


async def test_a_request_moves_the_deal_and_the_money(ada: AsyncClient) -> None:
    lead_id = (await add_lead(ada))["id"]
    payment = await create(ada, lead_id, total=100001.01)
    assert (payment["number"], payment["deposit"], payment["balance"]) == ("0001", 50000.51, 50000.5)

    refused = await move(ada, payment["id"], "SENT")
    assert refused.status_code == 409 and refused.json()["error"]["code"] == "no_payment_details"
    await ada.patch("/me", json={"payment_details": BANK})
    sent = (await move(ada, payment["id"], "SENT")).json()
    assert sent["payment_details"]["account_number"] == "0123456789"
    lead = (await ada.get(f"/leads/{lead_id}")).json()
    assert lead["status"] == "PROPOSAL_SENT" and lead["deal_value"] == 100001.01
    money = (await ada.get("/dashboard")).json()["money"][0]
    assert money == {"currency": "NGN", "pipeline": 100001.01, "collected": 0, "pending": 0}

    await move(ada, payment["id"], "DEPOSIT_PAID")
    assert (await ada.get(f"/leads/{lead_id}")).json()["status"] == "DEPOSIT_PAID"
    money = (await ada.get("/dashboard")).json()["money"][0]
    assert money == {"currency": "NGN", "pipeline": 0, "collected": 50000.51, "pending": 50000.5}
    await move(ada, payment["id"], "PAID_IN_FULL")
    money = (await ada.get("/dashboard")).json()["money"][0]
    assert (money["collected"], money["pending"]) == (100001.01, 0)

    # Marked by mistake: moving back clears the later dates, and never moves the deal backwards.
    back = (await move(ada, payment["id"], "SENT")).json()
    assert back["deposit_paid_at"] is None and back["paid_at"] is None and back["sent_at"]
    assert (await ada.get(f"/leads/{lead_id}")).json()["status"] == "DEPOSIT_PAID"


async def test_sent_requests_keep_their_terms(ada: AsyncClient) -> None:
    await ada.patch("/me", json={"payment_details": BANK})
    lead_id = (await add_lead(ada))["id"]
    payment = await create(ada, lead_id)
    await move(ada, payment["id"], "SENT")
    await ada.patch("/me", json={"payment_details": {**BANK, "account_number": "9999999999"}})
    path = f"/payments/{payment['id']}"
    assert (await ada.get("/payments")).json()[0]["payment_details"]["account_number"] == "0123456789"
    assert (await ada.put(path, json=payment_body(total=1))).status_code == 409
    assert (await ada.delete(path)).status_code == 409
    await move(ada, payment["id"], "DRAFT")
    assert (await ada.put(path, json=payment_body(total=1))).status_code == 200
    assert (await ada.delete(path)).status_code == 204


async def test_numbers_are_never_shared(ada: AsyncClient) -> None:
    lead_id = (await add_lead(ada))["id"]
    async with new_client() as one, new_client() as two:
        for client in (one, two):
            client.cookies.update(ada.cookies)
        made = await asyncio.gather(*(create(client, lead_id) for client in (one, two, one, two)))
    assert sorted(item["number"] for item in made) == ["0001", "0002", "0003", "0004"]


@pytest.mark.parametrize(
    "change", [{"total": 0}, {"total": -5}, {"total": 1.005}, {"deposit_percent": 0}, {"scope": " "}]
)
async def test_bad_amounts_are_refused(ada: AsyncClient, change: dict[str, object]) -> None:
    lead_id = (await add_lead(ada))["id"]
    assert (await ada.post(f"/leads/{lead_id}/payments", json=payment_body(**change))).status_code == 422


async def test_other_people_cannot_reach_a_request(ada: AsyncClient, ben: AsyncClient) -> None:
    payment_id = (await create(ada, (await add_lead(ada))["id"]))["id"]
    path = f"/payments/{payment_id}"
    for attempt in (
        ben.get(f"{path}/pdf"),
        ben.put(path, json=payment_body()),
        ben.delete(path),
        move(ben, payment_id, "SENT"),
    ):
        assert (await attempt).status_code == 404
    assert (await ben.get("/payments")).json() == []


async def test_pdf_has_the_logo_and_survives_any_text(ada: AsyncClient, anonymous: AsyncClient) -> None:
    buffer = io.BytesIO()
    Image.new("RGBA", (900, 300), (151, 64, 31, 128)).save(buffer, "PNG")
    profile = (await ada.post("/me/logo", files={"file": ("logo.png", buffer.getvalue(), "image/png")})).json()
    logo = await anonymous.get(f"/media/logos/{profile['logo_id']}.png")
    assert Image.open(io.BytesIO(logo.content)).size == (480, 160)
    assert (await ada.post("/me/logo", files={"file": ("x.png", b"<svg/>", "image/png")})).status_code == 422

    await ada.patch("/me", json={"payment_details": BANK})
    lead_id = (await add_lead(ada))["id"]
    payment = await create(ada, lead_id, client_name="Adé\u2019s Hall 🎉", scope="Line one\nLine two\n" + "word " * 190)
    for status in ("SENT", "DEPOSIT_PAID", "PAID_IN_FULL"):
        pdf = await ada.get(f"/payments/{payment['id']}/pdf")
        assert pdf.status_code == 200 and pdf.content.startswith(b"%PDF-")
        assert "payment-request-0001.pdf" in pdf.headers["content-disposition"]
        await move(ada, payment["id"], status)

    await ada.delete("/me/logo")
    assert (await anonymous.get(f"/media/logos/{profile['logo_id']}.png")).status_code == 404


def test_money_is_written_for_people() -> None:
    from decimal import Decimal

    assert format_money(Decimal("150000.00"), Currency.NGN) == "₦150,000"
    assert format_money(Decimal("99.50"), Currency.USD) == "$99.50"
