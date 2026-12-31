# Research Tools and Trial Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Executed natively in one session, as the user approved.

**Goal:** Let a person connect Firecrawl and Serper, then find out with real businesses whether photos can be collected, Facebook first.

**Architecture:** Research tools reuse the sealing from step 1, in their own small table. The trial is a throwaway script outside the repository. The main build is planned after its result.

**Spec:** `docs/superpowers/specs/2026-12-31-lead-research-design.md`

## Global constraints

- The key rules of step 1 apply: sealed, last four characters only, never logged, fixed addresses, no redirects.
- 10 key tests an hour, shared with AI keys.

## Review focus

1. A tool that accepts the key but does not say how many credits are left still counts as connected.
2. Serper answers 403 for a bad key, and Firecrawl 401. Both mean "refused".
3. A key with no credits left is saved, and the page says 0 left.
4. An outage must not be reported as a bad key.

### Task 1: API

**Files:** create `app/services/research/{__init__,tools}.py`, `app/routers/research.py`, `migrations/versions/0005_service_keys.py`, `tests/test_research_tools.py`; modify `models.py`, `schemas.py`, `main.py`, `tests/test_isolation.py`.

**Produces:** `TOOLS: dict[str, Tool]`; `open_tool_key(row) -> SecretStr`; `GET /research/tools`, `POST /research/tools {tool, key}`, `POST /research/tools/{tool}/test`, `DELETE /research/tools/{tool}`.

- [ ] Tests for each line above, for account separation, and for keys staying out of responses, logs and the table.

### Task 2: Page

**Files:** create `web/src/components/app/research-tools.tsx`, `key-form.tsx`; modify `ai-connect.tsx`, `queries.ts`, `types.ts`, the settings page, `e2e/fake-ai.mjs`, `e2e/flow.spec.ts`.

- [ ] The key form is shared with AI providers. Browser test connects a tool and removes it. Look at it on desktop and phone.

### Task 3: Trial, needs the user's keys

- [ ] 10 Ikorodu businesses with a Facebook page. For each: what Firecrawl returns for the page, how many image results come from that page, and whether the images download. Same for Instagram where one is found.
- [ ] Report the numbers. If neither works, try a Facebook reading service before planning the main build.
