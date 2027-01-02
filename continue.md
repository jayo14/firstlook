# Continue here

Updated 2027-01-02. The upgraded FirstLook build is finished and committed. The roadmap and decisions are in `docs/plan.md`.

## State

**Newest change, 2027-01-02, on the branch `sector-leads`: twelve sectors for cold calls.**

- **Sector** is a field on a lead (`services/sectors.py`). It sets the lead's type, the first words of its preview and its page layout (`web/src/lib/sectors.ts`, `components/preview/sector-page.tsx`). Leads outside the sectors keep the general templates.
- **Nothing is invented.** A new page lists the usual services of the sector, each marked as an example. They disappear when the site is handed over. Testimonials need the words, who said them and where they were read.
- **Website status** is none, dead, parked, unsure or live (`services/websites.py`). The website check sets it, and a person can set it too. Openers and the call script never say that there is no website when nobody has checked.
- **Leads page:** filters for sector, website, last call and next follow-up, and "Export call list", which writes a CSV file of every match with a phone number, up to 2,000.
- **Migration `0011`** fills in the sector, website status and last call of saved leads, and makes every area load again. Deploy the API before the web app, which needs the new fields.
- **Area loading was broken for everyone.** On 2027-01-02 Overture's index answered 410 for every release, while the data itself was still there. Without the index, the finder now reads all 16 files. Here it took from under 30 seconds to over two minutes, and the limit is 280 seconds. It has not run on Pxxl yet.

**Before that, 2027-01-01: search engines and AI tools can read the public site.** `web/src/lib/site.ts` lists every public page, and the sitemap, `robots.txt`, `llms.txt`, metadata and structured data read it. New pages: three guides, About and Privacy. The Lagos guide uses our own count from Overture Maps. Invented ratings were removed from the landing page: **no rating may be shown anywhere unless it was read from Google.** `firstlook.app` shows a parked page and may not be ours, so it is not used. The real address is `https://firstlook.codegallantx.tech`, which `SITE_URL` on Vercel and `WEB_ORIGIN` on Pxxl must both be. The contact address is in `site.ts`. The terms page (`/terms`) was written without a lawyer. It names no legal owner yet, and it says Nigerian law applies.

**Before that: every lead has a next step, and the landing page was redesigned.** `api/app/services/next_step.py` works out one step for each lead and sorts the list by urgency, and the Leads page shows it as a button. The landing page now leads with the call: a photo with the real script over it, a colour for each step, the five groups of businesses, and three previews. Photos are listed in `web/src/assets/photos/CREDITS.md`.

**Before that: the search covers 14 kinds of business that can pay, and shows Google ratings.** Salons, barbers, spas and restaurants are out. The research and the numbers are in `docs/kinds-of-business.md`. Ratings use the person's Serper key at 3 credits each (`services/finder/ratings.py`): with a button on the search, and when a lead is saved, together with the top three places nearby. Businesses with many good reviews come first. Saving a lead can now cost up to 8 credits. Google Maps also names websites, so those are checked too. **Serper's Maps search has never been tried with a real key.** Migration `0010` removes saved searches for the dropped kinds and makes every area load again.

From the ReviewGap and webdesign.so notes the user pasted, not built: an opportunity score, stale or unanswered reviews, a before and after for old websites, review QR codes, review widgets and monthly client reports.

**Earlier the same day: only businesses that need a website can be saved as leads.** Before, saving one from the "Has a website" tab labelled it "No website". Email services, short links and the company register no longer count as a website, and a business email such as `info@name.ng` is checked for a website. In Ikorodu, 268 of 358 have no website, 45 have a broken one, 5 an insecure one and 40 a working one. 

**FirstLook looks for missing websites itself.** `services/finder/search.py` tries the email's domain and likely addresses made from the name. This runs in the background after a search, and again when a lead is saved. `services/finder/verify.py` then searches Google if the person has a Serper key, which costs up to 2 searches for each business and is remembered for 30 days. When Google shows nothing, "No working website" is ticked for them. In a sample of 60 Ikorodu businesses listed without a website, 5 had one, Domino's among them. Of 34 known sites that load, names alone found 8, and many of the rest are on free hosts. The Google step is tested with stand-in answers only, never with a real key. Leads added by hand or by CSV are checked when their Check step is first opened, and the page shows what was found.

**Website checks have their own worker and queue, `websites`.** In the shared queue they held up sign-in emails. `start.sh` starts both workers, so the container uses more memory.

**The landing page text matches the product again** (2027-01-01): five steps, the website search, and where keys are kept.

**Searching every kind of business at once** is possible with "All kinds" in the Find leads list. There are 16 kinds, set in `apps/api/app/services/finder/trades.py`. Adding one also needs a new read of each area.

**The user tests on the live app.** Pxxl deploys `main` from GitHub, last seen at `a27d0c4`. The local app was stopped and its database `firstlook_next` was deleted on 2027-01-01, at the user's request. Databases for the automated tests are still there.

The upgraded build is finished. After it, four steps were agreed. Designs and plans are in `docs/superpowers/`.

1. **AI providers page: built and tested.** Not yet tried with a real key.
2. **Lead research: design approved** (`docs/superpowers/specs/2026-12-31-lead-research-design.md`). The keys page for Firecrawl and Serper is built and tested. **Next: the trial, which waits for the user's keys.** `$S/trial.py <their email>` checks 10 businesses, but it was written for the local database, which is gone. Decide how to run it against the live app first. Plan the main build after its result.
3. Personal previews from that research, automatic first, with screenshots as an optional extra.
4. Own template links, then email checks.

**The direction, set by the user on 2027-01-01:** FirstLook prepares everything. The freelancer only makes the cold call, forwards messages and decides, and can ask FirstLook for a script at any time. Calls come first, and messages support them.

Built from that, and from a video on cold outreach the user shared (lead with their problem, ask one question, listen, let them count the cost, accept a no, follow up two or three times, keep the numbers up):

- **First message** (`opener`): one problem and one question, with no link. The preview goes in a second message, when they answer. Follow-ups mention a preview only if one was sent.
- **Call step** on every lead: a script (`web/src/lib/call-script.ts`), a button to call, and four results that plan the next step.
- **Ask for a script** (`api/app/services/ai/scripts.py`): the person describes the moment and their AI writes the words. Invented numbers and claims are refused. Tested with stand-in AI only.
- **Your calls** on the home page, and "Make it now" for a preview that is missing.

Not built yet: finding new businesses on a schedule, so a fresh list waits every morning, and preparing previews before they are asked for.

**Photos:** these leads have no website, so photos come mostly from Facebook. In Ikorodu, 354 of 358 businesses list a Facebook page and 2 list an Instagram name. The trial tests that first. If Firecrawl and Serper both fail, try a service that reads public Facebook pages before planning the main build.

| Check | Result |
| --- | --- |
| API tests, plain login, 2027-01-02 | 381 passed. CI also runs the superuser login |
| API ruff, mypy, dependency audit | clean |
| Web types, eslint, format, build, audit | clean |
| Browser tests, 2027-01-02 | All 10 passed with `--workers=1`, in separate runs. More at once times out on this machine |
| Made-up keys against the six real providers | all refused, nothing saved |

## Not proven yet

- A real key for each provider, and whether the free labels match what each account is charged.
- Migrations `0003` to `0009` (`0010` was tried on a small one) on a database that already has leads.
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
