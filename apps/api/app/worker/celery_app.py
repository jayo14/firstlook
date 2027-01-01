from celery import Celery

from app.core.config import get_settings


def _create_celery() -> Celery:
    redis_url = get_settings().redis_url
    app = Celery("firstlook", broker=redis_url, include=["app.worker.tasks"])
    app.conf.update(
        task_ignore_result=True,
        task_serializer="json",
        accept_content=["json"],
        # Tasks are safe to repeat, so a job from a crashed worker is run again.
        task_acks_late=True,
        task_reject_on_worker_lost=True,
        task_time_limit=120,
        task_soft_time_limit=90,
        worker_prefetch_multiplier=1,
        worker_max_tasks_per_child=200,
        broker_connection_retry_on_startup=True,
        broker_transport_options={"visibility_timeout": 600, "socket_timeout": 5, "socket_connect_timeout": 5},
        # Fail fast when a web request queues a job and Redis is down.
        task_publish_retry_policy={"max_retries": 1, "interval_start": 0.1, "interval_max": 0.2},
        # Looking for websites takes minutes, so it has its own worker. Sign-in emails must never wait behind it.
        task_routes={"firstlook.check_sites": {"queue": "websites"}},
        timezone="UTC",
        beat_schedule={"purge-expired": {"task": "firstlook.purge_expired", "schedule": 900.0}},
    )
    return app


celery_app = _create_celery()
