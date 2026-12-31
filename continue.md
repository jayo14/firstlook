# Continue here

Updated 2026-12-31. The upgraded FirstLook build is finished and committed. The roadmap and decisions are in `docs/plan.md`.

## State

The upgraded build is finished. After it, four steps were agreed. Designs and plans are in `docs/superpowers/`.

1. **AI providers page: built and tested.** Not yet tried with a real key.
2. **Lead research: next. It needs a design first.** Agreed so far: Firecrawl and Serper, run only for leads the person picks, sources shown, photos approved by the person, and "None found" with a date instead of a promise that there is no website.
3. Personal previews from that research, automatic first, with screenshots as an optional extra.
4. Own template links, then email checks.

| Check | Result |
| --- | --- |
| API tests, plain and superuser login | 210 passed on each |
| API ruff, mypy, dependency audit | clean |
| Web types, eslint, format, build, audit | clean |
| Browser tests | 7 passed, including key privacy and failover |
| Made-up keys against the six real providers | all refused, nothing saved |

## Not proven yet

- A real key for each provider, and whether the free labels match what each account is charged.
- A real Pxxl or Vercel deploy, and email through Resend.
- Migrations `0003` and `0004` on a database that already has leads.
- Dragging on a real touch screen.

## Waiting for the user

`main` is pushed to `github.com/jayo14/firstlook`. The user chose to keep it public.

- The local test app and its data are deleted when the user says testing is done.

## Tell the user

- Leads come from Overture Maps open data, not Google Places, because Google's terms do not allow storing the details. Review numbers are typed in by the user.
- The statistics in the pasted spec are unverified and are not used on the site.

## Running locally

`S=/tmp/claude-1000/s/778464435929/scratchpad`. A reboot can clear this folder, including the databases. README has the setup from zero.

- Web on 3100, API on 8100, PostgreSQL on 55432, Redis on 56379. `. $S/env.sh` sets the variables.
- Sign-in emails arrive in the test inbox at http://localhost:8025 (`python3 $S/inbox.py`). It keeps them in memory only.
- Browser tests read links from the worker's log, so start the worker with `EMAIL_BACKEND=console` for them, the API with `AI_TEST_URL=http://127.0.0.1:8200`, and `node e2e/fake-ai.mjs`.
- `$S/apitest.sh` runs the API tests with both logins at once, in about 30 seconds.
- Browser tests: `SITE_URL=http://localhost:3100 E2E_MAIL_LOG=$S/worker.log E2E_BROWSER_CHANNEL=chrome pnpm test:e2e`
