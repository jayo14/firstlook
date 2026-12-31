import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from starlette.concurrency import run_in_threadpool

from app.core.config import get_settings
from app.core.db import get_async_engine
from app.core.errors import register_error_handlers
from app.core.middleware import BodyLimitMiddleware, SameOriginMiddleware, SecurityHeadersMiddleware
from app.core.rate_limit import get_redis
from app.routers import ai, auth, finder, health, leads, me, payments, photos, previews, public, research
from app.services.storage import get_storage


@asynccontextmanager
async def _lifespan(_: FastAPI) -> AsyncIterator[None]:
    # A deployment that cannot store photos should fail its health check, not fail people later.
    await run_in_threadpool(get_storage().check)
    yield
    await get_async_engine().dispose()
    await get_redis().aclose()


def create_app() -> FastAPI:
    settings = get_settings()
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
    app = FastAPI(
        title="FirstLook API",
        lifespan=_lifespan,
        docs_url=None,
        redoc_url=None,
        openapi_url=None if settings.is_production else "/openapi.json",
    )
    register_error_handlers(app)
    # The last one added runs first.
    app.add_middleware(BodyLimitMiddleware)
    app.add_middleware(SameOriginMiddleware, allowed_origin=settings.web_origin)
    app.add_middleware(SecurityHeadersMiddleware)
    for module in (health, auth, me, finder, leads, photos, previews, payments, ai, research, public):
        app.include_router(module.router)
    return app


app = create_app()
