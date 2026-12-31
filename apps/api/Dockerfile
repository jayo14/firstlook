# One image for three processes. The API is the default command.
#   worker:    celery -A app.worker.celery_app worker --loglevel=info --concurrency=2
#   scheduler: celery -A app.worker.celery_app beat --loglevel=info --schedule=/tmp/beat
FROM ghcr.io/astral-sh/uv:python3.13-trixie-slim AS build
WORKDIR /srv
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy UV_PYTHON_DOWNLOADS=never
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project

FROM python:3.13-slim-trixie
WORKDIR /srv
RUN useradd --system --uid 10001 firstlook && mkdir -p /srv/var && chown firstlook /srv/var
COPY --from=build /srv/.venv ./.venv
COPY alembic.ini ./
COPY migrations ./migrations
COPY app ./app
ENV PATH="/srv/.venv/bin:$PATH" PYTHONUNBUFFERED=1 PORT=8000
USER firstlook
EXPOSE 8000
CMD ["sh", "-c", "exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT} --no-server-header"]
