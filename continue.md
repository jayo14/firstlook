# Continue here

Updated 2027-01-01. The upgraded FirstLook build is finished and committed. The roadmap and decisions are in `docs/plan.md`.

## State

**Newest change, 2027-01-01: only businesses that need a website can be saved as leads.** Before, saving one from the "Has a website" tab labelled it "No website". Email services, short links and the company register no longer count as a website, and a business email such as `info@name.ng` is checked for a website. In Ikorodu, 268 of 358 have no website, 45 have a broken one, 5 an insecure one and 40 a working one. 

**FirstLook looks for missing websites itself.** `services/finder/search.py` tries the email's domain and likely addresses made from the name. This runs in the background after a search, and again when a lead is saved. `services/finder/verify.py` then searches Google if the person has a Serper key, which costs up to 2 searches for each business and is remembered for 30 days. When Google shows nothing, "No working website" is ticked for them. In a sample of 60 Ikorodu businesses listed without a website, 5 had one, Domino's among them. Of 34 known sites that load, names alone found 8, and many of the rest are on free hosts. The Google step is tested with stand-in answers only, never with a real key. Leads added by hand or by CSV are checked when their Check step is first opened, and the page shows what was found.

**Website checks have their own worker and queue, `websites`.** In the shared queue they held up sign-in emails. `start.sh` starts both workers, so the container uses more memory.

**The landing page text matches the product again** (2027-01-01): five steps, the website search, and where keys are kept.

**Searching every kind of business at once** is possible with "All kinds" in the Find leads list. There are 8 kinds, set in `apps/api/app/services/finder/trades.py`. Adding one also needs a new read of each area.

**The user tests on the live app.** Pxxl deploys `main` from GitHub, last seen at `a27d0c4`. The local app was stopped and its database `firstlook_next` was deleted on 2027-01-01, at the user's request. Databases for the automated tests are still there.

The upgraded build is finished. After it, four steps were agreed. Designs and plans are in `docs/superpowers/`.

1. **AI providers page: built and tested.** Not yet tried with a real key.
2. **Lead research: design approved** (`docs/superpowers/specs/2026-12-31-lead-research-design.md`). The keys page for Firecrawl and Serper is built and tested. **Next: the trial, which waits for the user's keys.** `$S/trial.py <their email>` checks 10 businesses, but it was written for the local database, which is gone. Decide how to run it against the live app first. Plan the main build after its result.
3. Personal previews from that research, automatic first, with screenshots as an optional extra.
4. Own template links, then email checks.

**Idea still open: a mostly autonomous FirstLook.** The user wants to only call, approve and decide. Ten modules were proposed: Scout, Cleaner, Researcher, Analyst, Builder, Inspector, Writer, Planner, Watcher and Learner, with one approval desk. FirstLook prepares, and the person does everything an owner sees or hears. Nothing is designed yet. The open question is what a normal morning with it looks like, and whether calls or messages are the main route. Lead research is built so that a schedule can start it later.

**Photos:** these leads have no website, so photos come mostly from Facebook. In Ikorodu, 354 of 358 businesses list a Facebook page and 2 list an Instagram name. The trial tests that first. If Firecrawl and Serper both fail, try a service that reads public Facebook pages before planning the main build.

| Check | Result |
| --- | --- |
| API tests, plain and superuser login | 262 passed on each |
| API ruff, mypy, dependency audit | clean |
| Web types, eslint, format, build, audit | clean |
| Browser tests | 7 passed with `--workers=2`. With more at once, clicks timed out on this machine |
| Made-up keys against the six real providers | all refused, nothing saved |

## Not proven yet

- A real key for each provider, and whether the free labels match what each account is charged.
- Migrations `0003` to `0008` on a database that already has leads.
- Dragging on a real touch screen.

## Waiting for the user

- **Keys for the trial.** Firecrawl and Serper, plus Groq or Gemini, added in Settings, tab "AI", in the live app once it has the newest code. Never in chat.
- **Pushing.** `github.com/jayo14/firstlook` is public by the user's choice. Push only when the user says so. `git status -sb` shows what is not there yet.
- **Before a deploy:** `KEY_ENCRYPTION_KEYS` must be set on the host. See `docs/deploy.md`.

## Tell the user

- Leads come from Overture Maps open data, not Google Places, because Google's terms do not allow storing the details. Review numbers are typed in by the user.
- The statistics in the pasted spec are unverified and are not used on the site.

## Running locally

`S=/tmp/claude-1000/s/778464435929/scratchpad`. A reboot can clear this folder, including the databases. README has the setup from zero.

- `$S/stack.sh real start` runs the app, after `createdb firstlook_next` on port 55432. `$S/stack.sh e2e start` runs a separate one on 3200 for the browser tests, with stand-in AI.
- Web on 3100, API on 8100, PostgreSQL on 55432, Redis on 56379. `. $S/env.sh` sets the variables.
- Sign-in emails arrive in the test inbox at http://localhost:8025 (`python3 $S/inbox.py`). It keeps them in memory only.
- `$S/apitest.sh` runs the API tests with both logins at once, in about 30 seconds.
- Browser tests: `SITE_URL=http://localhost:3200 E2E_MAIL_LOG=$S/worker-e2e.log E2E_BROWSER_CHANNEL=chrome pnpm test:e2e`
