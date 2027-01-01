# FirstLook

FirstLook finds local businesses that need a website, turns each one into a live phone preview, and writes the message you
send yourself. It also tracks follow-ups, deals and payment requests. See [docs/plan.md](docs/plan.md).

| Part | Folder | Stack |
| --- | --- | --- |
| Web | `apps/web` | Next.js, TypeScript, shadcn/ui, Tailwind CSS, TanStack Query and Table, Zustand |
| API | `apps/api` | FastAPI, SQLAlchemy, Alembic, PostgreSQL |
| Worker | `apps/api/app/worker` | Celery, Redis, DuckDB |

## Run it locally

You need Node 22, pnpm, [uv](https://docs.astral.sh/uv/), PostgreSQL 16 and Redis.

Create a user and two databases:

```sh
psql -U postgres -c "create role firstlook login password 'firstlook' nosuperuser nobypassrls"
psql -U postgres -c "create database firstlook owner firstlook" -c "create database firstlook_test owner firstlook"
```

Copy both `.env.example` files, then check that `PROXY_SECRET` and `API_PROXY_SECRET` match:

```sh
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
```

Start each of these in its own terminal:

```sh
cd apps/api && uv sync && uv run alembic upgrade head && uv run uvicorn app.main:app --reload
cd apps/api && uv run celery -A app.worker.celery_app worker --queues=celery,websites --loglevel=info
cd apps/web && pnpm install && pnpm dev
```

The lead finder reads [Overture Maps](https://overturemaps.org) open data, so it needs an internet connection.

Open http://localhost:3000. With `EMAIL_BACKEND=console`, the sign-in link is printed in the worker's terminal.

## Check it

```sh
cd apps/api && uv run ruff check . && uv run mypy && uv run pytest
cd apps/web && pnpm lint && pnpm typecheck && pnpm test
```

`pytest` empties the `firstlook_test` database and Redis database 9. Set `TEST_DATABASE_URL` and `TEST_REDIS_URL` to use
others.

The browser tests need the whole stack running and the worker's log in a file. Start the API with
`AI_TEST_URL=http://127.0.0.1:8200` first, so that they use a stand-in for the AI providers:

```sh
cd apps/web && node e2e/fake-ai.mjs
cd apps/web && E2E_MAIL_LOG=/path/to/worker.log pnpm test:e2e
```

One of them searches a real area, so the first run can take a few minutes.

## Deploy it

See [docs/deploy.md](docs/deploy.md) for Pxxl and Vercel, step by step.

## How it stays safe

- **Sessions.** Sign-in links work once and last 15 minutes. Only hashes of links and sessions are stored. The session cookie
  is `HttpOnly`, and changes are accepted only from `WEB_ORIGIN`.
- **Separate accounts.** Every query filters by user. PostgreSQL row-level security enforces the same rule underneath.
- **AI keys.** Each key is encrypted with AES-256-GCM and tied to one account and provider. The master key stays in the
  server's settings, outside the database. Keys are never returned, logged or queued, and go only to fixed provider addresses.
- **No invented facts.** AI copy with a number, price or claim that is not in the lead's details is refused. The rest must be
  confirmed line by line before the API will publish it.
- **Concept pages.** They carry `noindex` until the deposit is paid and the site is marked as live.
- **Photos.** Files are decoded and re-encoded, which removes location data. Only JPG, PNG and WebP are read.

Provider logos come from [Lobe Icons](https://github.com/lobehub/lobe-icons) (MIT) and from Token Harbor.
