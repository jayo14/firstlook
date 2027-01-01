"""The search and reading services people connect for research, with sealed keys."""

import asyncio
import uuid
from collections.abc import Callable
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Any

import httpx
from pydantic import SecretStr
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.errors import AppError, not_found
from app.core.secrets import Sealed, current_version, seal, unseal
from app.models import ServiceKey

_TEST_SECONDS = 20


@dataclass(frozen=True)
class Tool:
    id: str
    name: str
    base_url: str
    keys_url: str
    about: str
    # A page that needs a key and costs nothing. It proves the key, and usually tells the credits left.
    account_path: str
    header: Callable[[str], dict[str, str]]
    credits: Callable[[Any], Any]
    refusals: frozenset[int]

    @property
    def address(self) -> str:
        test_url = get_settings().ai_test_url
        return f"{test_url}/{self.id}" if test_url else self.base_url


TOOLS: dict[str, Tool] = {
    tool.id: tool
    for tool in (
        Tool(
            "firecrawl", "Firecrawl", "https://api.firecrawl.dev", "https://www.firecrawl.dev/app/api-keys",
            "Searches the web, and reads pages and Instagram.", "/v2/team/credit-usage",
            lambda key: {"Authorization": f"Bearer {key}"}, lambda body: body["data"]["remainingCredits"],
            frozenset({401, 403}),
        ),
        Tool(
            "serper", "Serper", "https://google.serper.dev", "https://serper.dev/api-keys",
            "Searches Google, so results are current.", "/account",
            lambda key: {"X-API-KEY": key}, lambda body: body["balance"], frozenset({401, 403}),
        ),
    )
}  # fmt: skip


class ToolFailure(Exception):  # noqa: N818
    def __init__(self, *, refused: bool) -> None:
        super().__init__("refused" if refused else "no answer")
        self.refused = refused


def new_client() -> httpx.AsyncClient:
    # Following a redirect could carry the key to another address.
    return httpx.AsyncClient(follow_redirects=False, timeout=None)  # noqa: S113 - every call has its own limit


async def check_key(tool: Tool, key: SecretStr) -> int | None:
    """Return the credits left, or None when the tool does not say. Raises ToolFailure when the key is not proven."""
    try:
        async with asyncio.timeout(_TEST_SECONDS), new_client() as client:
            response = await client.get(
                f"{tool.address}{tool.account_path}", headers=tool.header(key.get_secret_value())
            )
    except (httpx.HTTPError, TimeoutError):
        # The original error holds the request, and the request holds the key.
        raise ToolFailure(refused=False) from None
    if response.status_code != 200:
        raise ToolFailure(refused=response.status_code in tool.refusals)
    try:
        left = tool.credits(response.json())
    except (KeyError, TypeError, ValueError):
        return None
    return max(int(left), 0) if isinstance(left, int | float) and abs(left) < 2**31 else None


async def _ask_serper(tool: Tool, key: SecretStr, path: str, question: dict[str, Any]) -> dict[str, Any]:
    """One question to Serper. Raises ToolFailure when there is no proper answer."""
    try:
        async with asyncio.timeout(_TEST_SECONDS), new_client() as client:
            response = await client.post(
                f"{tool.address}{path}", headers=tool.header(key.get_secret_value()), json=question
            )
        body = response.json() if response.status_code == 200 else None
    except (httpx.HTTPError, TimeoutError, ValueError):
        raise ToolFailure(refused=False) from None
    if not isinstance(body, dict):
        raise ToolFailure(refused=response.status_code in tool.refusals)
    return body


async def search_google(tool: Tool, key: SecretStr, query: str, country: str) -> dict[str, Any]:
    """One Google search. It costs 1 credit."""
    return await _ask_serper(tool, key, "/search", {"q": query, "gl": country.lower(), "num": 10})


MAPS_CREDITS = 3


async def search_maps(tool: Tool, key: SecretStr, query: str, near: tuple[float, float] | None) -> dict[str, Any]:
    """One Google Maps search, which is the one that shows ratings. It costs MAPS_CREDITS."""
    position = {"ll": f"@{near[0]:.6f},{near[1]:.6f},15z"} if near else {}
    return await _ask_serper(tool, key, "/maps", {"q": query, **position})


def _owner(user_id: uuid.UUID, tool: str) -> str:
    return f"{user_id}:tool:{tool}"


def open_tool_key(row: ServiceKey) -> SecretStr:
    """Open the stored key. Seals it again when the master key has changed since."""
    owner = _owner(row.user_id, row.tool)
    key = unseal(Sealed(row.key_data, row.key_nonce, row.key_version), owner)
    if row.key_version != current_version():
        sealed = seal(key, owner)
        row.key_data, row.key_nonce, row.key_version = sealed.data, sealed.nonce, sealed.version
    return key


def _problem(tool: Tool, failure: ToolFailure) -> AppError:
    text = (
        f"{tool.name} refused this key. Copy it again, or make a new one."
        if failure.refused
        else f"{tool.name} did not answer properly. Try again in a minute."
    )
    return AppError(422, "tool_refused" if failure.refused else "tool_failed", text, fields={"key": text})


async def connect_tool(db: AsyncSession, user_id: uuid.UUID, tool: Tool, key: SecretStr) -> ServiceKey:
    """Test a key, then save it. Nothing is stored when it does not work."""
    await db.commit()  # Do not hold a database connection while waiting for the tool.
    try:
        left = await check_key(tool, key)
    except ToolFailure as failure:
        raise _problem(tool, failure) from None
    sealed = seal(key, _owner(user_id, tool.id))
    values = {
        "key_data": sealed.data,
        "key_nonce": sealed.nonce,
        "key_version": sealed.version,
        "key_hint": key.get_secret_value()[-4:],
        "refused": False,
        "credits_left": left,
        "checked_at": datetime.now(UTC),
    }
    statement = insert(ServiceKey).values(user_id=user_id, tool=tool.id, **values)
    await db.execute(statement.on_conflict_do_update(constraint="service_keys_user_tool_key", set_=values))
    await db.commit()
    return await get_tool(db, user_id, tool.id)


async def recheck_tool(db: AsyncSession, user_id: uuid.UUID, tool_id: str) -> ServiceKey:
    row = await get_tool(db, user_id, tool_id)
    tool, key = TOOLS[row.tool], open_tool_key(row)
    await db.commit()
    try:
        row.credits_left = await check_key(tool, key)
    except ToolFailure as failure:
        row.refused = row.refused or failure.refused
        await db.commit()
        raise _problem(tool, failure) from None
    row.refused, row.checked_at = False, datetime.now(UTC)
    await db.commit()
    return row


async def get_tool(db: AsyncSession, user_id: uuid.UUID, tool_id: str) -> ServiceKey:
    row = await db.scalar(
        select(ServiceKey)
        .where(ServiceKey.user_id == user_id, ServiceKey.tool == tool_id)
        .execution_options(populate_existing=True)
    )
    if row is None or row.tool not in TOOLS:
        raise not_found("This tool")
    return row


async def list_tools(db: AsyncSession, user_id: uuid.UUID) -> list[ServiceKey]:
    return list(await db.scalars(select(ServiceKey).where(ServiceKey.user_id == user_id)))
