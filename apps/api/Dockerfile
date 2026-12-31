FROM ghcr.io/astral-sh/uv:python3.13-trixie-slim AS build
WORKDIR /srv
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy UV_PYTHON_DOWNLOADS=never
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project

FROM python:3.13-slim-trixie
WORKDIR /srv
RUN useradd --system --user-group --uid 10001 --home-dir /srv firstlook
COPY --from=build /srv/.venv ./.venv
# The lead finder reads remote files with this DuckDB extension. Fetch it now, so running needs no write access.
ENV DUCKDB_EXTENSION_DIR=/srv/duckdb
RUN mkdir duckdb && .venv/bin/python -c "import duckdb; duckdb.connect(config={'extension_directory': '/srv/duckdb'}).execute('install httpfs; load httpfs')"
COPY alembic.ini start.sh ./
COPY migrations ./migrations
COPY app ./app
ENV PATH="/srv/.venv/bin:$PATH" PYTHONUNBUFFERED=1 PORT=8000 MEDIA_ROOT=/data
EXPOSE 8000
# start.sh switches to the firstlook user before it runs anything that takes requests.
CMD ["./start.sh"]
