from typing import Annotated

from fastapi import Depends, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.db import get_db, scope_to_user
from app.core.errors import AppError
from app.models import User
from app.services.auth import find_session_user

Db = Annotated[AsyncSession, Depends(get_db)]


async def get_current_user(request: Request, db: Db) -> User:
    token = request.cookies.get(get_settings().session_cookie)
    user = await find_session_user(db, token) if token else None
    if user is None:
        raise AppError(401, "signed_out", "Sign in to continue.")
    await scope_to_user(db, user.id)
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]
