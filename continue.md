# Continue here

Handoff written 2026-12-31, partway through the upgraded FirstLook build. The roadmap and decisions are in `docs/plan.md`.

## What was asked for

- Build the upgraded spec, with planning left to the assistant: lead finder, 6-step onboarding, preview with a before/after toggle, review check and view tracking, messages by WhatsApp/Instagram/email with follow-ups on day 3 and 7, objection playbook, deal pipeline (list and board), payment requests with PDF, and client handover. Static HTML export, white-label domains and credit packs are for V2.
- Use a shadcn dashboard template for the workspace. Keep the current look, but make it cleaner and able to grow.
- Use the current SVG logo everywhere as the brand.
- Keep the landing page design: "the landing page is perfect".
- Clean code: no mock or demo logic, no security holes. shadcn strictly.
- Commit after each feature, with short one-line messages, as `jayo14`, with no Claude attribution.
- The local test app and its data get deleted when the user says testing is done. They have not said so yet.

## State

**API (`apps/api`): built and committed**, up to migration `0003`. One small change is uncommitted: the public preview response now includes `email` and `instagram_handle` (`schemas.py`, `routers/public.py`). It has no test of its own yet.

**Web (`apps/web`): all pages are written, and NOTHING from this phase is committed.** About 90 changed paths. Do not discard the working tree.

- Workspace: sidebar, header, command menu, notices, home, find leads, leads list and board, import, follow-ups, previews, payments, playbook, tabbed settings.
- Lead tabs: Check, Preview, Message, Deal.
- Public preview: `concept-view.tsx`, `view-tracker.tsx`, plus clinic/spa and hotel/shortlet templates.
- Onboarding: `components/app/onboarding.tsx` at `/setup`.
- Brand: `icon.svg`, favicon, apple icon, social image, manifest, `public/icon-*.png`.
- Landing: finder step, "Templates made for a phone", and a question about where the businesses come from.

## Checks

| Check | Result on the current code |
| --- | --- |
| Web types and eslint | clean |
| Web unit tests | 26 passed, before the last two small lint fixes |
| API ruff and mypy | clean |
| API tests | 125 passed before the small uncommitted change; the re-run was interrupted |
| Production build, e2e, any look at the new screens | **not done** |

## Next steps

1. Run the API tests again, and add one for the two new public fields.
2. Look at every new screen on desktop and phone, and fix what looks wrong. None has been seen rendered yet.
3. Commit the web work in focused steps.
4. Update `e2e/flow.spec.ts` and `helpers.ts` for onboarding, the new statuses, `/message` and the handover wording. Add flows for the finder, board, payments and onboarding. Then run the production build and e2e.
5. Deployment: install DuckDB `httpfs` in the Dockerfile (`DUCKDB_EXTENSION_DIR=/srv/duckdb`), then update `.env.example`, `docs/deploy.md` (1–2 GB memory, outbound access to Overture and Nominatim), README and CI. The Docker image has never been built.
6. Move the test app to the new version. Try migration `0003` on a `pg_dump` copy of `firstlook_demo` first; it is untested on that data. Existing accounts with a name skip onboarding, so use a new email to see it.

## Tell the user

- Leads come from Overture Maps open data, not Google Places. Google's terms do not allow storing business names, addresses or reviews. So review numbers are typed in by the user, and review gaps are not found automatically.
- The statistics in the pasted spec are unverified and are not used on the site.
- Still unanswered: create a private GitHub repo `jayo14/firstlook` and push? There is no remote, so all work is only on this computer.

## Running locally

`S=/tmp/claude-1000/s/014703128017/scratchpad`. A reboot can clear this folder, including the test databases.

| What | Where |
| --- | --- |
| User's test app (old version) | web 3000, API 8000, inbox http://localhost:8025, database `firstlook_demo`, Redis db 5 |
| New version | web 3100 (`next dev`), API 8100, database `firstlook_next`, Redis db 4, logs in `$S/next/`; just started, not confirmed working |
| Postgres and Redis | 127.0.0.1:55432 (data in `$S/pg`) and 127.0.0.1:56379 |

- Port 3000 serves from `apps/web/.next`, so `next build` there would break the test app. A copy of the old version is ready in the git worktree `$S/demo/app`; serve port 3000 from its `apps/web` before building.
- `$S/apitest.sh` runs the API tests with both a plain and a superuser database login.
- `$S/render/app.mjs` takes screenshots, but still uses the old statuses, routes and port.
- Earlier transcript: `~/.claude/projects/-home-codegallantx-moi-firstlook/eedbbe78-e0d9-492a-be9a-d281cc1cdfaf.jsonl`
