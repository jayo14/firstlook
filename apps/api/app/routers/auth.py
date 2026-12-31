from fastapi import APIRouter, Request, Response

from app.core.config import get_settings
from app.core.errors import AppError
from app.core.rate_limit import enforce_limit
from app.core.security import client_ip
from app.deps import CurrentUser, Db
from app.schemas import MagicLinkRequest, VerifyRequest
from app.services import auth
from app.services.jobs import enqueue
from app.worker.tasks import send_login_link

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/magic-link", status_code=202)
async def request_magic_link(data: MagicLinkRequest, request: Request) -> None:
    """Email a sign-in link. The reply is the same whether or not the account exists."""
    await enforce_limit("magic-ip", client_ip(request), limit=20, window_seconds=3600)
    await enforce_limit("magic-email", data.email, limit=5, window_seconds=900)
    if not await enqueue(send_login_link, data.email):
        raise AppError(503, "unavailable", "We could not send the email. Try again in a minute.")


@router.post("/verify", status_code=204)
async def verify(data: VerifyRequest, request: Request, response: Response, db: Db) -> None:
    await enforce_limit("verify-ip", client_ip(request), limit=30, window_seconds=900)
    token = await auth.redeem_login_token(db, data.token)
    settings = get_settings()
    response.set_cookie(
        settings.session_cookie,
        token,
        max_age=settings.session_days * 86400,
        path="/",
        httponly=True,
        secure=settings.is_production,
        samesite="lax",
    )


def _clear_cookie(response: Response) -> None:
    settings = get_settings()
    response.delete_cookie(
        settings.session_cookie, path="/", httponly=True, secure=settings.is_production, samesite="lax"
    )


@router.post("/sign-out", status_code=204)
async def sign_out(request: Request, response: Response, db: Db) -> None:
    if token := request.cookies.get(get_settings().session_cookie):
        await auth.end_session(db, token)
    _clear_cookie(response)


@router.post("/sign-out-everywhere", status_code=204)
async def sign_out_everywhere(user: CurrentUser, response: Response, db: Db) -> None:
    await auth.end_all_sessions(db, user.id)
    _clear_cookie(response)
