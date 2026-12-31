"""Queue background work from request handlers without blocking the event loop."""

import logging
from typing import Any

from celery import Task
from kombu.exceptions import OperationalError as BrokerError
from redis.exceptions import RedisError
from starlette.concurrency import run_in_threadpool

logger = logging.getLogger(__name__)


async def enqueue(task: Task, *args: Any) -> bool:
    """Queue a task. Returns False when the queue cannot be reached."""
    try:
        await run_in_threadpool(task.apply_async, args)
    except (BrokerError, RedisError, OSError):
        logger.exception("Could not queue %s", task.name)
        return False
    return True
