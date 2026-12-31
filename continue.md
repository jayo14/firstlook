# Continue here

Updated 2027-01-01. The upgraded FirstLook build is finished and committed. The roadmap and decisions are in `docs/plan.md`.

## State

The upgraded build is finished. After it, four steps were agreed. Designs and plans are in `docs/superpowers/`.

1. **AI providers page: built and tested.** Not yet tried with a real key.
2. **Lead research: design approved** (`docs/superpowers/specs/2026-12-31-lead-research-design.md`). The keys page for Firecrawl and Serper is built and tested. **Next: the trial, which waits for the user's keys in the local app.** `$S/trial.py <their email>` checks 10 businesses. Plan the main build after its result.
3. Personal previews from that research, automatic first, with screenshots as an optional extra.
4. Own template links, then email checks.

**Idea still open: a mostly autonomous FirstLook.** The user wants to only call, approve and decide. Ten modules were proposed: Scout, Cleaner, Researcher, Analyst, Builder, Inspector, Writer, Planner, Watcher and Learner, with one approval desk. FirstLook prepares, and the person does everything an owner sees or hears. Nothing is designed yet. The open question is what a normal morning with it looks like, and whether calls or messages are the main route. Lead research is built so that a schedule can start it later.

**Photos:** these leads have no website, so photos come mostly from Facebook. In Ikorodu, 354 of 358 businesses list a Facebook page and 2 list an Instagram name. The trial tests that first. If Firecrawl and Serper both fail, try a service that reads public Facebook pages before planning the main build.

| Check | Result |
| --- | --- |
| API tests, plain and superuser login | 224 passed on each |
| API ruff, mypy, dependency audit | clean |
| Web types, eslint, format, build, audit | clean |
| Browser tests | 7 passed, including key privacy and failover |
| Made-up keys against the six real providers | all refused, nothing saved |

## Not proven yet

- A real key for each provider, and whether the free labels match what each account is charged.
- A real Pxxl or Vercel deploy, and email through Resend.
- Migrations `0003` to `0005` on a database that already has leads.
- Dragging on a real touch screen.

## Waiting for the user

- **Keys for the trial.** Firecrawl and Serper, plus Groq or Gemini, added in Settings, tab "AI", at http://localhost:3100. Never in chat. Also the email they signed in with.
- **Pushing.** `github.com/jayo14/firstlook` is public by the user's choice. Push only when the user says so. `git status -sb` shows what is not there yet.
- **Before a deploy:** `KEY_ENCRYPTION_KEYS` must be set on the host. See `docs/deploy.md`.
- The local test app and its data are deleted when the user says testing is done.

## Tell the user

- Leads come from Overture Maps open data, not Google Places, because Google's terms do not allow storing the details. Review numbers are typed in by the user.
- The statistics in the pasted spec are unverified and are not used on the site.

## Running locally

`S=/tmp/claude-1000/s/778464435929/scratchpad`. A reboot can clear this folder, including the databases. README has the setup from zero.

- `$S/stack.sh real start` runs the app. `$S/stack.sh e2e start` runs a separate one on 3200 for the browser tests, with stand-in AI.
- Web on 3100, API on 8100, PostgreSQL on 55432, Redis on 56379. `. $S/env.sh` sets the variables.
- Sign-in emails arrive in the test inbox at http://localhost:8025 (`python3 $S/inbox.py`). It keeps them in memory only.
- `$S/apitest.sh` runs the API tests with both logins at once, in about 30 seconds.
- Browser tests: `SITE_URL=http://localhost:3200 E2E_MAIL_LOG=$S/worker-e2e.log E2E_BROWSER_CHANNEL=chrome pnpm test:e2e`
