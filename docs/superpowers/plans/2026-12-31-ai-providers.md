# AI Providers Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Executed natively in one session, as the user approved.

**Goal:** Connect several AI providers with safely stored keys, and move between models and providers when one fails.

**Architecture:** Keys are sealed with AES-256-GCM in a new tenant table. One async client speaks the shared chat format of all six providers. `run()` walks the person's providers and models in order, and every AI feature goes through it.

**Tech stack:** FastAPI, SQLAlchemy, Redis, httpx, `cryptography`; Next.js, TanStack Query, dnd-kit.

**Spec:** `docs/superpowers/specs/2026-12-31-ai-providers-design.md`

## Global constraints

- A key never appears in a response, log line, error, job argument or event. Only its last four characters may.
- Provider addresses are fixed in code, HTTPS only, and redirects are not followed.
- 30 seconds for each try, 90 for a task, 10 key tests an hour.
- shadcn parts only, stone and rust theme, short plain wording.
- Commits as `jayo14`, one line, no other attribution.

## Review focus

1. A key pasted with spaces or a line break is trimmed, and other whitespace is refused. (Task 3)
2. A model that wraps JSON in prose, code fences or `<think>` still counts. (Task 4)
3. A provider that answers 200 with an empty or odd body moves to the next model. (Task 2)
4. A chosen model that vanished is skipped, not fatal. (Task 4)
5. Redis being down does not stop AI work. (Task 4)

## Change to the spec

403 moves to the next model. OpenRouter uses it for moderated prompts and others for one blocked model, so it does not prove a bad key. 401 does, and so does Gemini's 400 "API key not valid". OpenAI's 429 `insufficient_quota` counts as out of credit.

---

### Task 1: Sealed keys and the table

**Files:** create `apps/api/app/core/secrets.py`, `migrations/versions/0004_ai_providers.py`, `tests/test_secrets.py`; modify `core/config.py`, `models.py`, `tests/test_isolation.py`.

**Produces:** `seal(value: SecretStr, owner: str) -> Sealed`, `unseal(sealed: Sealed, owner: str) -> SecretStr`, `Sealed(data: bytes, nonce: bytes, version: int)`, `current_version() -> int`; model `AiProvider`.

- [ ] Tests: round trip; same input gives different bytes; a different owner raises `SecretError`; an old version opens after a new one is added; production without `KEY_ENCRYPTION_KEYS`, or with a key that is not 32 bytes, is refused.
- [ ] Setting format `version:base64,version:base64`. The highest version seals. Outside production an empty value uses a fixed development key.
- [ ] Migration adds `ai_providers` with owner policy and forced row security. Run on both logins. Commit.

### Task 2: Provider list and client

**Files:** create `app/services/ai/registry.py`, `client.py`, `tests/test_ai_client.py`.

**Produces:** `PROVIDERS: dict[str, Provider]`; `Model(id, name, free, images, context)`; `rank(provider, models) -> list[Model]`; `list_models(provider, key) -> list[Model]`; `chat(provider, key, model, messages, timeout) -> str`; `AiFailure(kind: FailureKind, retry_after: int | None)` with kinds `REFUSED, NO_CREDIT, LIMITED, MISSING, BLOCKED, BROKEN`.

- [ ] Tests with `httpx.MockTransport`: every status in the failover table; empty body is `BROKEN`; a redirect is not followed; free models rank first; non-text models are dropped; the exception text never holds the key. Commit.

### Task 3: Connect, reorder and remove

**Files:** create `app/services/ai/providers.py`, `app/routers/ai.py`, `tests/test_ai_providers.py`; modify `schemas.py`, `main.py`, `worker/tasks.py`.

**Produces:** `GET /ai/providers -> {catalog, connected}`, `POST /ai/providers {provider, key}`, `PATCH /ai/providers/{provider} {enabled?, models?}`, `PUT /ai/providers/order {providers}`, `POST /ai/providers/{provider}/test`, `DELETE /ai/providers/{provider}`.

- [ ] Tests: three working models are saved, one reads images; a list that works with a key that does not saves nothing; no response or log holds the key; the stored bytes do not hold it; a second account sees nothing; only listed models can be chosen; the eleventh test in an hour is refused.
- [ ] Lists older than a day are refreshed by a job that carries only ids. Commit.

### Task 4: Failover and the rewrite

**Files:** create `app/services/ai/run.py`, `app/services/ai/writing.py`, `tests/test_ai_run.py`; modify `routers/ai.py`, `schemas.py`.

**Produces:** `Task[T](system, prompt, parse: Callable[[str], T], needs_images=False)`; `run(db, user_id, task) -> Answer[T]` with `value, provider, model`; `read_json(text) -> dict`; `POST /leads/{lead_id}/rewrite`.

- [ ] Tests: each failover row; resting models are skipped; image tasks skip text models; invented facts move on; all failing names each provider; nothing connected is `409 no_ai`. The claim checks from `ai.test.ts` move here. Commit.

### Task 5: The page

**Files:** create `web/src/components/app/ai-providers.tsx`, `ai-connect.tsx`, `ai-models.tsx`, `sortable.tsx`, `provider-logo.tsx`, `public/providers/*.svg`; modify `ai-rewrite.tsx`, `onboarding.tsx`, settings page, `queries.ts`, `types.ts`, `proxy.ts`, `use-sign-out.ts`; delete `lib/ai.ts`, `lib/ai.test.ts`, `stores/ai-key.ts`, `ai-settings.tsx`.

- [ ] The old browser key is deleted on load, with a note to add it again.
- [ ] Look at the page on desktop and phone. Commit.

### Task 6: Browser test and docs

**Files:** modify `e2e/flow.spec.ts`, `README.md`, `docs/deploy.md`, `.env.example`, `docs/plan.md`, `continue.md`.

- [ ] A fake provider server, reachable only through a development setting, proves add, reorder, remove and a rewrite through the second provider.
- [ ] Full checks: API on both logins, web checks, build, browser tests, production-only imports. Commit.
