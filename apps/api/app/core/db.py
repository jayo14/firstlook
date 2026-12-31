"""Database engines and tenant scoping.

Every tenant table has row-level security. Policies compare the row with the
transaction-local settings below, so a query that forgets its user filter
returns nothing instead of another person's data.

PostgreSQL does not apply row-level security to superusers, and hosts often
give out a superuser login. In that case each transaction also switches to
APP_ROLE, which has no such right. The migrations create it.
"""

import uuid
from collections.abc import AsyncIterator, Iterator
from contextlib import contextmanager
from functools import lru_cache
from typing import Any

from sqlalchemy import Connection, Engine, create_engine, event, text
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import Session, SessionTransaction, sessionmaker

from app.core.config import get_settings

APP_ROLE = "firstlook_app"

_SCOPE = text(
    f"""
    select
        set_config('app.user_id', :user_id, true),
        set_config('app.public_slug', :slug, true),
        set_config('role', case when rolsuper or rolbypassrls then '{APP_ROLE}' else 'none' end, true)
    from pg_roles where rolname = session_user
    """  # noqa: S608
)

# Transaction poolers such as PgBouncer cannot keep server-side prepared statements.
_CONNECT_ARGS: dict[str, Any] = {"prepare_threshold": None}


def _scope_params(session: Session) -> dict[str, str]:
    return {
        "user_id": str(session.info.get("user_id") or ""),
        "slug": str(session.info.get("public_slug") or ""),
    }


@event.listens_for(Session, "after_begin")
def _apply_scope(session: Session, _: SessionTransaction, connection: Connection) -> None:
    connection.execute(_SCOPE, _scope_params(session))


@lru_cache
def get_async_engine() -> AsyncEngine:
    return create_async_engine(
        get_settings().database_url, pool_pre_ping=True, pool_size=5, max_overflow=5, connect_args=_CONNECT_ARGS
    )


@lru_cache
def _async_sessions() -> async_sessionmaker[AsyncSession]:
    return async_sessionmaker(get_async_engine(), expire_on_commit=False)


@lru_cache
def get_sync_engine() -> Engine:
    return create_engine(
        get_settings().database_url, pool_pre_ping=True, pool_size=2, max_overflow=2, connect_args=_CONNECT_ARGS
    )


@lru_cache
def _sync_sessions() -> sessionmaker[Session]:
    return sessionmaker(get_sync_engine(), expire_on_commit=False)


async def get_db() -> AsyncIterator[AsyncSession]:
    async with _async_sessions()() as session:
        yield session


async def scope_to_user(session: AsyncSession, user_id: uuid.UUID) -> None:
    """Limit this session to one user's rows, now and in its later transactions."""
    session.sync_session.info["user_id"] = user_id
    await session.execute(_SCOPE, _scope_params(session.sync_session))


async def scope_to_public_slug(session: AsyncSession, slug: str) -> None:
    """Allow this session to read the one published preview with this slug."""
    session.sync_session.info["public_slug"] = slug
    await session.execute(_SCOPE, _scope_params(session.sync_session))


@contextmanager
def worker_session(user_id: uuid.UUID | None = None) -> Iterator[Session]:
    with _sync_sessions()() as session:
        if user_id is not None:
            session.info["user_id"] = user_id
        yield session
