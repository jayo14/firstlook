import asyncio

import pytest
from httpx import AsyncClient
from sqlalchemy import text

from app.core.db import get_async_engine
from tests.conftest import link_token, new_client


async def test_link_signs_in_once(anonymous: AsyncClient, outbox: list[tuple[str, str]]) -> None:
    assert (await anonymous.get("/me")).status_code == 401
    assert (await anonymous.post("/auth/magic-link", json={"email": " Ada@Example.com "})).status_code == 202
    token = link_token(outbox)

    response = await anonymous.post("/auth/verify", json={"token": token})
    assert response.status_code == 204
    cookie = response.headers["set-cookie"].lower()
    assert "httponly" in cookie and "samesite=lax" in cookie
    assert (await anonymous.get("/me")).json()["email"] == "ada@example.com"

    again = await anonymous.post("/auth/verify", json={"token": token})
    assert again.status_code == 400 and again.json()["error"]["code"] == "bad_link"


async def test_only_one_of_two_simultaneous_uses_wins(anonymous: AsyncClient, outbox: list[tuple[str, str]]) -> None:
    await anonymous.post("/auth/magic-link", json={"email": "ada@example.com"})
    body = {"token": link_token(outbox)}
    async with new_client() as one, new_client() as two:
        codes = await asyncio.gather(one.post("/auth/verify", json=body), two.post("/auth/verify", json=body))
    assert sorted(response.status_code for response in codes) == [204, 400]


async def test_new_link_replaces_the_old_one(anonymous: AsyncClient, outbox: list[tuple[str, str]]) -> None:
    await anonymous.post("/auth/magic-link", json={"email": "ada@example.com"})
    first = link_token(outbox)
    await anonymous.post("/auth/magic-link", json={"email": "ada@example.com"})
    assert (await anonymous.post("/auth/verify", json={"token": first})).status_code == 400
    assert (await anonymous.post("/auth/verify", json={"token": link_token(outbox)})).status_code == 204


@pytest.mark.parametrize("table", ["login_tokens", "sessions"])
async def test_expired_credentials_are_refused(
    anonymous: AsyncClient, outbox: list[tuple[str, str]], table: str
) -> None:
    await anonymous.post("/auth/magic-link", json={"email": "ada@example.com"})
    if table == "sessions":
        await anonymous.post("/auth/verify", json={"token": link_token(outbox)})
    async with get_async_engine().begin() as connection:
        await connection.execute(text(f"update {table} set expires_at = now() - interval '1 second'"))
    if table == "sessions":
        assert (await anonymous.get("/me")).status_code == 401
    else:
        assert (await anonymous.post("/auth/verify", json={"token": link_token(outbox)})).status_code == 400


async def test_raw_tokens_are_not_stored(anonymous: AsyncClient, outbox: list[tuple[str, str]]) -> None:
    await anonymous.post("/auth/magic-link", json={"email": "ada@example.com"})
    async with get_async_engine().begin() as connection:
        stored = (await connection.execute(text("select token_hash from login_tokens"))).scalar_one()
    assert link_token(outbox).encode() not in bytes(stored)


async def test_sign_out_ends_the_session_on_the_server(ada: AsyncClient) -> None:
    cookies = dict(ada.cookies)
    assert (await ada.post("/auth/sign-out")).status_code == 204
    async with new_client() as thief:
        thief.cookies.update(cookies)
        assert (await thief.get("/me")).status_code == 401


async def test_sign_out_everywhere(sign_in) -> None:
    phone, laptop = await sign_in("ada@example.com"), await sign_in("ada@example.com")
    assert (await phone.post("/auth/sign-out-everywhere")).status_code == 204
    assert (await laptop.get("/me")).status_code == 401


@pytest.mark.parametrize("origin", [None, "https://evil.example", "http://testserver.evil.example", "null"])
async def test_other_sites_cannot_change_anything(ada: AsyncClient, origin: str | None) -> None:
    headers = {"Origin": origin} if origin else {}
    del ada.headers["Origin"]
    response = await ada.patch("/me", json={"display_name": "Changed"}, headers=headers)
    assert response.status_code == 403
    assert (await ada.get("/me")).json()["display_name"] == "Ada"


async def test_login_emails_are_limited(anonymous: AsyncClient, outbox: list[tuple[str, str]]) -> None:
    codes = [
        (await anonymous.post("/auth/magic-link", json={"email": "ada@example.com"})).status_code for _ in range(6)
    ]
    assert codes == [202] * 5 + [429]
    assert len(outbox) == 5


async def test_client_ip_needs_the_proxy_secret(anonymous: AsyncClient, outbox: list[tuple[str, str]]) -> None:
    async def ask(number: int, secret: str) -> int:
        headers = {"X-Client-IP": f"10.0.0.{number}", "X-Proxy-Secret": secret}
        body = {"email": f"user{number}@example.com"}
        return (await anonymous.post("/auth/magic-link", json=body, headers=headers)).status_code

    assert {await ask(n, "test-proxy-secret") for n in range(25)} == {202}
    assert 429 in {await ask(n, "wrong") for n in range(100, 125)}


async def test_profile_rules(ada: AsyncClient) -> None:
    assert (await ada.get("/me")).json()["whatsapp_number"] == "2348030000001"
    for body in (
        {"display_name": ""},
        {"display_name": None},
        {"whatsapp_number": "12345"},
        {"pitch_template": "No link here"},
        {"license_tier": "global_ltd"},
        {"email": "other@example.com"},
    ):
        assert (await ada.patch("/me", json=body)).status_code == 422, body
