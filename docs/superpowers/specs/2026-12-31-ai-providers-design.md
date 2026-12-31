# AI providers page: design

Step 1 of 4. Later steps, each with its own design: lead research, personal previews, own template links with email checks.

## Why

Previews have to feel made for one business, and FirstLook has to research that business in the background. Both need AI that keeps working when one free provider runs out or goes down, with the tab closed. Today one key lives in the browser and one model is used, so any failure stops the work.

## Goals

- Connect several AI providers, each with a key that is tested before it is saved.
- Start with three good models chosen, free ones where the provider has them.
- Move to the next model, then the next provider, without the person doing anything.
- Keep the keys safe on the server.

## Not in this step

- Firecrawl and Serper keys. They arrive with lead research and use the same storage.
- AI paid for by FirstLook. Each person brings their own keys.
- Custom server addresses. They would let a person point our server at private machines.
- Usage charts and spending limits.

**It has failed if** a key can be read back from the app, a log or a database copy, or if AI work stops while another connected provider could have done it.

## Approaches

| | Trade-off |
| --- | --- |
| **A. Encrypted on our server (chosen by the user)** | Works in the background and on every device. We become responsible for the keys, and the public promise about them changes. |
| B. In the browser, as now | We never hold keys. Work stops with the tab, and some providers may refuse calls from a browser. |
| C. A hosted router such as OpenRouter only | Least code. One company down means all AI is down, and it does not use the other free tiers. |

## What the person sees

Settings, tab "AI":

```text
AI providers                                      [+ Add provider]
FirstLook tries these from top to bottom.

:: [logo] Groq         Working          key ...4f2a        [...]
     1  gpt-oss-120b      Free
     2  qwen3.8-27b       Free   Reads images
     3  gpt-oss-20b       Free                   [Change models]

:: [logo] OpenRouter   Limit reached, back in 12 min       [...]
:: [logo] OpenAI       Key refused                 [Replace key]
```

**Adding one.** Choose a provider by logo. The panel says whether it has a free tier, warns if free use lets the provider keep prompts, and links to the page where keys are made. Paste the key and press "Test and save". FirstLook checks it, lists its models and preselects three. The person can change or reorder them, then finish. A key that fails is not saved, and the message says why.

**Order.** Drag providers and models, or use the keyboard. The menu has: test again, replace key, turn off, remove. Removing asks first and deletes the key at once.

**When AI is used.** A small note says which model wrote the text. If every model fails, one message says what happened with each provider and links here.

The same add panel replaces the AI step in setup. It can still be skipped.

## Providers at launch

| Provider | Address | Free models are |
| --- | --- | --- |
| Groq | `https://api.groq.com/openai/v1` | all, within its free limits |
| OpenRouter | `https://openrouter.ai/api/v1` | those priced at zero |
| Google Gemini | `https://generativelanguage.googleapis.com/v1beta/openai` | those on our list |
| NVIDIA | `https://integrate.api.nvidia.com/v1` | all, within its free limits |
| Token Harbor | `https://tokenharbor.ai/v1` | those ending in `:free` |
| OpenAI | `https://api.openai.com/v1` | none |

All six accept the same request format, so one client serves them. A provider is one entry in a list in the code. The builder checks each free rule against the provider's own documentation before launch.

## Testing a key and choosing models

1. Ask the provider for its models. Drop the ones that do not write text.
2. Rank them: free first, then our short list of preferred model families, then larger context. When nothing is free, the cheapest suitable models come first and are labelled "Paid".
3. Send a tiny request to the top models until three have answered. **Listing models is not proof:** NVIDIA returned its list for a made-up key when this was checked.
4. Save the key, the model list and the three choices. With fewer than three working models, save those and say so. With none, save nothing.

At least one choice reads images when the provider has such a model, because lead research will need it. The model list is refreshed once a day. A chosen model that disappears is skipped and marked.

## Failover

One function, `run(user, task)`, is the only way the app calls AI. It takes the enabled providers in order, and each one's models in order.

| What happens | What it does |
| --- | --- |
| Timeout, 5xx, or an unusable reply | Next model |
| Model missing | Next model. Mark that model |
| Limit reached (429) | Rest this model for the time the provider states, or 60 seconds. Next model |
| Out of credit (402) | Rest the provider for an hour. Next provider |
| Key refused (401, 403) | Mark "Key refused" and stop using it until it is replaced. Next provider |

- Each try has 30 seconds, and the whole task has 90. Resting times are kept in Redis.
- A task can require image reading. Models without it are skipped.
- A reply that adds facts the lead does not have counts as unusable. The check that does this today moves from the browser to the server.
- Paid models are used only when the person chose them.

## Key safety

- **Encryption.** AES-256-GCM from the `cryptography` package, with a new random nonce for each key. The user id and provider are bound to the ciphertext, so a row copied to another account does not decrypt.
- **Master key.** `KEY_ENCRYPTION_KEYS`, set on the host and never in the database or the repository. Production does not start without it. It accepts several versions, so it can be changed without anyone re-entering keys.
- **Never shown again.** The API returns the last four characters only. No route returns a key.
- **Never logged.** Keys are held in `SecretStr`, sent only in the authorisation header, and kept out of errors, job arguments and events. A provider's raw error text is not shown or stored.
- **Only to its provider.** Addresses are fixed in the code, HTTPS only, and redirects are not followed.
- **Separate accounts.** The new table has the same row-level security as the others, tested with both database logins.
- **Limits.** 10 key tests an hour for each account.
- **Removal** deletes the row. Database backups keep the encrypted copy until they expire.

What this does not cover: someone who controls the running server can use the keys. The page advises making a separate key for FirstLook with a spending limit.

## Changes to what exists

- The browser stops calling AI providers, and their addresses leave the content security policy.
- A key saved in the browser is not uploaded silently. The page asks for it again and deletes the old copy.
- Signing out no longer removes keys. The Settings text, README and test that say "FirstLook never receives it" are rewritten to describe the new storage.
- Logos are SVG files kept in the project, from Lobe Icons (MIT licence). It has no Token Harbor logo, so that one comes from their own site. Nothing is loaded from other sites at run time.

## Data

`ai_providers`: id, user id, provider, encrypted key, nonce, master key version, last four characters, position, enabled, state, chosen models in order, model list, checked at. One row for each user and provider.

## Tests

- **API:** each failover row above with a fake provider, image-only tasks, the free-first ranking, and the "list works but key does not" case.
- **Safety:** no route, log line or job contains the key; the stored value is not readable; a row moved to another user fails; changing the master key works.
- **Browser:** add, reorder and remove a provider, and a rewrite that succeeds through the second provider.
- **By hand:** one real key for each provider before launch. The user supplies them on the page, not in chat.

## Left to the builder

File layout, exact wording, and the preferred model families, which are kept in one list that is easy to update.
