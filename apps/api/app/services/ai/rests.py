"""Remember which providers and models are over their limit, and for how long.

This only saves pointless requests. When Redis is down, everything is simply tried again.
"""

import contextlib
import uuid

from redis.exceptions import RedisError

from app.core.rate_limit import get_redis


def _key(user_id: uuid.UUID, provider: str, model: str = "") -> str:
    return f"ai:rest:{user_id}:{provider}:{model}"


async def start_rest(user_id: uuid.UUID, provider: str, seconds: int, model: str = "") -> None:
    with contextlib.suppress(RedisError):
        await get_redis().set(_key(user_id, provider, model), 1, ex=max(seconds, 1))


async def rest_left(user_id: uuid.UUID, provider: str, model: str = "") -> int:
    try:
        return max(int(await get_redis().ttl(_key(user_id, provider, model))), 0)
    except RedisError:
        return 0


async def end_rests(user_id: uuid.UUID, provider: str, models: list[str]) -> None:
    with contextlib.suppress(RedisError):
        await get_redis().delete(*(_key(user_id, provider, model) for model in ("", *models)))
