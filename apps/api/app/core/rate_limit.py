import hashlib
from functools import lru_cache

from redis.asyncio import Redis
from redis.exceptions import RedisError

from app.core.config import get_settings
from app.core.errors import AppError

# INCR and EXPIRE run together, so a crash between them cannot leave a counter without an end.
_HIT = """
local count = redis.call('INCR', KEYS[1])
if count == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
return {count, redis.call('TTL', KEYS[1])}
"""


@lru_cache
def get_redis() -> Redis:
    return Redis.from_url(get_settings().redis_url, socket_timeout=3, socket_connect_timeout=3)


async def enforce_limit(name: str, subject: str, *, limit: int, window_seconds: int) -> None:
    """Count one use and refuse it past the limit. Refuses too when Redis is unreachable."""
    digest = hashlib.sha256(subject.encode()).hexdigest()[:32]
    try:
        count, ttl = await get_redis().eval(_HIT, 1, f"limit:{name}:{digest}", str(window_seconds))
    except RedisError as exc:
        raise AppError(503, "unavailable", "FirstLook is busy. Try again in a minute.") from exc
    if int(count) > limit:
        raise AppError(
            429,
            "rate_limited",
            "Too many tries. Wait a little, then try again.",
            headers={"Retry-After": str(max(int(ttl), 1))},
        )
