import logging

from fastapi import APIRouter
from redis.exceptions import RedisError
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from app.core.errors import AppError
from app.core.rate_limit import get_redis
from app.deps import Db

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/health", tags=["health"])


@router.get("/live")
async def live() -> dict[str, str]:
    return {"status": "ok"}


@router.get("/ready")
async def ready(db: Db) -> dict[str, str]:
    try:
        await db.execute(text("select 1"))
        await get_redis().ping()
    except (SQLAlchemyError, RedisError) as exc:
        logger.exception("Readiness check failed")
        raise AppError(503, "not_ready", "A required service is not reachable.") from exc
    return {"status": "ok"}
