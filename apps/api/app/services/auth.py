import uuid
from datetime import UTC, datetime, timedelta

from sqlalchemy import delete, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.errors import AppError
from app.core.security import hash_token, new_token
from app.models import LoginToken, User, UserSession


def issue_login_token(db: Session, email: str) -> str:
    """Replace any earlier link for this email with a new one. Only its hash is stored."""
    token = new_token()
    db.execute(delete(LoginToken).where(LoginToken.email == email))
    db.add(
        LoginToken(
            email=email,
            token_hash=hash_token(token),
            expires_at=datetime.now(UTC) + timedelta(minutes=get_settings().login_token_minutes),
        )
    )
    db.commit()
    return token


async def redeem_login_token(db: AsyncSession, token: str) -> str:
    """Use up a login token and return a new session token. The account is made on first use."""
    now = datetime.now(UTC)
    # DELETE ... RETURNING lets exactly one of two simultaneous requests win.
    email = await db.scalar(
        delete(LoginToken)
        .where(LoginToken.token_hash == hash_token(token), LoginToken.expires_at > now)
        .returning(LoginToken.email)
    )
    if email is None:
        raise AppError(400, "bad_link", "This sign-in link has expired or was already used.")

    await db.execute(insert(User).values(email=email).on_conflict_do_nothing(index_elements=[User.email]))
    user_id = await db.scalar(select(User.id).where(User.email == email))
    session_token = new_token()
    db.add(
        UserSession(
            user_id=user_id,
            token_hash=hash_token(session_token),
            expires_at=now + timedelta(days=get_settings().session_days),
        )
    )
    await db.commit()
    return session_token


async def find_session_user(db: AsyncSession, token: str) -> User | None:
    return await db.scalar(
        select(User)
        .join(UserSession, UserSession.user_id == User.id)
        .where(UserSession.token_hash == hash_token(token), UserSession.expires_at > datetime.now(UTC))
    )


async def end_session(db: AsyncSession, token: str) -> None:
    await db.execute(delete(UserSession).where(UserSession.token_hash == hash_token(token)))
    await db.commit()


async def end_all_sessions(db: AsyncSession, user_id: uuid.UUID) -> None:
    await db.execute(delete(UserSession).where(UserSession.user_id == user_id))
    await db.commit()
