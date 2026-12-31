# FirstLook

FirstLook turns a local business with no website into a live phone preview and a WhatsApp message you send yourself.

| Part | Folder | Stack |
| --- | --- | --- |
| Web | `apps/web` | Next.js, TypeScript, shadcn/ui, Tailwind CSS, TanStack Query and Table, Zustand |
| API | `apps/api` | FastAPI, SQLAlchemy, Alembic, PostgreSQL |
| Worker | `apps/api/app/worker` | Celery, Redis |

## Run it locally

You need Node 22, pnpm, [uv](https://docs.astral.sh/uv/), PostgreSQL 16 and Redis.

Create a database user that is **not** a superuser. Superusers skip row-level security, and the tests check for this.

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
cd apps/api && uv run celery -A app.worker.celery_app worker --loglevel=info
cd apps/web && pnpm install && pnpm dev
```

Open http://localhost:3000. With `EMAIL_BACKEND=console`, the sign-in link is printed in the worker's terminal.

## Check it

```sh
cd apps/api && uv run ruff check . && uv run mypy && uv run pytest
cd apps/web && pnpm lint && pnpm typecheck && pnpm test
```

`pytest` empties the `firstlook_test` database and Redis database 9. Set `TEST_DATABASE_URL` and `TEST_REDIS_URL` to use
others.

The browser tests need the whole stack running and the worker's log in a file:

```sh
cd apps/web && E2E_MAIL_LOG=/path/to/worker.log pnpm test:e2e
```

## Deploy it

**Web on Vercel.** Set the root folder to `apps/web`, and set `API_URL`, `API_PROXY_SECRET` and `NEXT_PUBLIC_SITE_URL`.

**API, worker and scheduler.** `apps/api/Dockerfile` builds one image for all three. The API is its default command, and the
other two commands are at the top of the file. Run `alembic upgrade head` before each release, and run only one scheduler.
Production settings are checked at startup: HTTPS, a real email provider and a proxy secret of 32 or more characters are
required. Use `STORAGE_BACKEND=s3` when the API and the worker do not share a disk.

## How it stays safe

- **Sessions.** Sign-in links work once and last 15 minutes. Only hashes of links and sessions are stored. The session cookie
  is `HttpOnly`, and changes are accepted only from `WEB_ORIGIN`.
- **Separate accounts.** Every query filters by user. PostgreSQL row-level security enforces the same rule underneath.
- **AI keys.** The browser calls OpenAI, Gemini or OpenRouter directly. The key is kept in that browser and is never sent to
  this API.
- **No invented facts.** AI copy with a number, price or claim that is not in the lead's details is refused. The rest must be
  confirmed line by line before the API will publish it.
- **Concept pages.** They carry `noindex` until the deposit is paid and the site is marked as live.
- **Photos.** Files are decoded and re-encoded, which removes location data. Only JPG, PNG and WebP are read.
