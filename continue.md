# Continue here

Updated 2026-12-31. The upgraded FirstLook build is finished and committed. The roadmap and decisions are in `docs/plan.md`.

## State

All six steps of the last handoff are done, except moving the old test app: its database was in a temporary folder that was cleared, so there was nothing left to move.

| Check | Result |
| --- | --- |
| API tests, plain and superuser login | 128 passed on each |
| API ruff and mypy | clean |
| Web types, eslint, format, unit tests | clean, 26 passed |
| Production build | works |
| Browser tests | 7 passed, including a real search in Ikorodu |
| Screens on desktop and phone | looked at, and fixed where needed |

## Not proven yet

- The Docker image. There is no Docker on this computer. CI builds it on the next push.
- A real Pxxl or Vercel deploy, email through Resend, and a real AI key.
- Migration `0003` on a database that already has leads.
- Dragging cards on the board on a real touch screen.

## Waiting for the user

- `origin` is `github.com/jayo14/firstlook`, which is **public**. It stops at `4c9d564`. Everything after that is only on this computer. Push, and should the repository be private?
- The local test app and its data are deleted when the user says testing is done.

## Tell the user

- Leads come from Overture Maps open data, not Google Places, because Google's terms do not allow storing the details. Review numbers are typed in by the user.
- The statistics in the pasted spec are unverified and are not used on the site.

## Running locally

`S=/tmp/claude-1000/s/778464435929/scratchpad`. A reboot can clear this folder, including the databases. README has the setup from zero.

- Web on 3100, API on 8100, PostgreSQL on 55432, Redis on 56379. `. $S/env.sh` sets the variables.
- Sign-in links are in `$S/worker.log`.
- `$S/apitest.sh` runs the API tests with both logins at once.
- Browser tests: `SITE_URL=http://localhost:3100 E2E_MAIL_LOG=$S/worker.log E2E_BROWSER_CHANNEL=chrome pnpm test:e2e`
