# LLM Price Calculator — live prices via OpenRouter, on TanStack Start

Date: 2026-12-14
Status: approved

## Intent

Prices today are a 53-row array hardcoded in `app/api/route.ts`. Every price change
needs a code edit and a deploy, and every new model release means someone notices
and adds a row. The site (`llmprice.siddhesh.cc`, Cloudflare Worker
`llm-price-calculator`) should show current prices and newly released models without
anyone touching the repo.

The owner also wants off Next.js / open-next onto TanStack Start, keeping TanStack
Table, and wants the data to come from a live upstream rather than a build artifact.

## Goals

- Prices and the model list refresh from a live upstream automatically: no cron, no
  KV/R2/D1, no redeploy.
- New models from the supported providers appear on their own.
- The public JSON endpoint `/api` keeps working with its current response shape:
  `[{ name, model, price: { inputCostInDollarsPerMillionTokens, outputCostInDollarsPerMillionTokens } }]`.
- Deploys through Cloudflare Workers with `@cloudflare/vite-plugin`, no open-next wrapper.
- TanStack Table v8 stays as the table implementation.

## Non-goals

- No price history or time series, no alerting, no per-provider price-change diffs.
- No auth, no database, no Cloudflare storage bindings.
- No scheduled job of any kind.
- No legacy/retired model pinning (see "Legacy rows" below).

## Anti-goals

- Serving stale prices without saying so.
- A blank table because one upstream call failed.
- Silently including batch / free / off-peak variants that misrepresent list price.

## Constraints

- Upstream: `GET https://openrouter.ai/api/v1/models`. Public, no auth, CORS `*`,
  466 models, ~908 KB. The body is a `{ data: [...] }` envelope, not a bare array;
  anything else must be treated as a broken response.
- `pricing.prompt` / `pricing.completion` are USD-per-token strings.
  `pricing.overrides[]` may hold token tiers (`min_prompt_tokens`) or time-window
  discounts (`utc_days` / `utc_start` / `utc_end`).
- Display names do not always start with the provider brand: `x-ai/grok-4.7` is named
  `SpaceXSI: Grok 4.7`. Name stripping must not assume the brand prefix.
- Runtime is workerd with `nodejs_compat`; parsing 908 KB of JSON per request is fine
  but we cache the normalized result instead.
- `wrangler.toml` says `name = "my-app"` while the live worker is
  `llm-price-calculator`. A deploy with the current config creates a second worker.
  This must be fixed as part of the migration.
- The `llmprice.fyi` domain has expired. `llmprice.siddhesh.cc` is canonical.
- Current `app/layout.tsx` uses `metadataBase: https://llmprice.fyi/`.

## Approaches considered

- **A — browser fetches OpenRouter directly.** No server data path at all; cheapest
  ongoing. Rejected: 908 KB per cold visit, no resilience when upstream is down or
  changes shape, and `/api` (advertised on the page) is lost.
- **B — browser → our `/api` → OpenRouter, cached 1h (chosen).** Same freshness as A
  (upstream changes at most a few times a week), but the Worker filters 466 models to
  ~195 before the client sees them, `/api` survives, and a committed snapshot covers
  upstream failure.
- **C — LiteLLM catalogue.** Broader provider coverage, but 5.4 MB, dated snapshot
  duplicates, provider-prefixed keys with no display names. Rejected.

## Data pipeline

`src/lib/prices.ts`, pure and unit-testable:

- **Provider map** (one config array, in display order):
  `openai → OpenAI`, `anthropic → Claude`, `google → Google`, `moonshotai → Moonshot`,
  `deepseek → Deepseek`, `qwen → Qwen`, `z-ai → Z.ai`, `minimax → MiniMax`,
  `x-ai → xAI`. Anything else is dropped.
- **Drop** ids containing `:` (`:batch`, `:free`, `:tee` variants).
- **Drop** models whose `architecture.output_modalities` excludes `text`.
- **Drop** models with a 0 or missing prompt/completion price.
- **Name** = `name` with everything up to and including the first `": "` removed.
- **Price** = `Number(pricing.prompt) * 1e6`, rounded to 4 decimal places; same for
  completion.
- **Tiers:** only overrides carrying `min_prompt_tokens` become rows. Base row is
  labelled `"<name> (<= <K>K)"`, each override row `"<name> (> <K>K)"`, thresholds
  sorted ascending. When a model has tiers, the base row keeps its `<=` label so the
  headline price is never the higher tier (matches today's
  `Gemini 2.5 Pro (<=200K)` / `(>200K)` rows).
- **Ignore** overrides without `min_prompt_tokens` (e.g. DeepSeek's `utc_*` off-peak
  windows). Base list price only. Time-windowed discounts cannot be an honest static
  row.
- **Dedupe** on `(provider, model)`, then sort by provider display order, then model.

## Routes

- `src/routes/api.ts` — `createFileRoute("/api")({ server: { handlers: { GET } } })`.
  - Cache the normalized payload `{ fetchedAt, models }` under a synthetic key in
    `caches.default`, TTL 1 hour, so `fetchedAt` is a real upstream fetch time rather
    than request time.
  - On success: `Cache-Control: public, max-age=3600`, `Access-Control-Allow-Origin: *`,
    `X-Price-Source: upstream`, `X-Prices-Fetched-At: <iso>`.
  - **Guards:** fewer than 20 rows total → full snapshot fallback. A provider that
    yields 0 rows while the total is healthy → backfill only that provider from the
    snapshot and send `X-Price-Partial: <names>`.
  - On failure or guard trip: serve `src/data/models.snapshot.json` with
    `Cache-Control: no-store` and `X-Price-Source: snapshot`. No expiry — the UI
    carries the warning.
- `src/routes/index.tsx` — the calculator page: unit / currency / input state, TanStack
  Query for `/api` and the currency API, the table.
- `src/routes/__root.tsx` — html shell, theme provider, Header, Footer, metadata
  (canonical `https://llmprice.siddhesh.cc/`).

## Fallback snapshot

`src/data/models.snapshot.json` is checked in and written by `pnpm sync:prices`
(`scripts/sync-prices.mjs`, plain Node): fetches OpenRouter, runs the same
normalization, writes `{ fetchedAt, models }`. Manual only. It exists so the page still
renders when upstream is unavailable.

## UI

- "Prices as of <date>" line under the intro, from `X-Prices-Fetched-At` or the
  snapshot's `fetchedAt`.
- Prominent amber notice when serving snapshot or partial data: which providers are
  cached, and from when.
- Provider filter select (All + nine providers) and a global text search above the
  table. Sorting unchanged. ~235 rows make both necessary.
- Provider colours: existing five unchanged; Qwen `#615CED`, Z.ai `#3859FF`,
  MiniMax `#E8442E`, xAI `#55B3FF` (black would collide with OpenAI's near-black).
- Header wordmark becomes `LLMPrice`.
- Units, currency conversion, skeleton, error alert, and column layout unchanged.

## Legacy rows

OpenRouter only carries current-generation models. About 40 of the current 53 rows
(Claude 3.x, o1/o3/o4, Gemini 1.0/1.5/2.0, `moonshot-v1-*`) do not exist there and are
dropped. This is intended: retired models nobody can call are noise in a price
calculator.

## File map

Keep: `components/*`, `lib/utils.ts` → `src/lib/utils.ts`, `types/util.ts`,
`app/globals.css` → `src/styles.css`, `public/*`, `asset/*`.

Remove: `app/`, `next.config.ts`, `open-next.config.ts`, `cloudflare-env.d.ts`,
`postcss.config.mjs`.

Add: `vite.config.ts`, `src/router.tsx`, `src/routes/{__root,index,api}.tsx`,
`src/lib/prices.ts`, `src/lib/prices.test.ts`, `src/data/models.snapshot.json`,
`src/data/openrouter.fixture.json`, `scripts/sync-prices.mjs`, `wrangler.jsonc`.

Dependencies out: `next`, `@opennextjs/cloudflare`, `eslint-config-next`,
`@tailwindcss/postcss`.

Dependencies in: `@tanstack/react-start`, `@tanstack/react-router`, `vite`,
`@vitejs/plugin-react`, `@cloudflare/vite-plugin`, `@tailwindcss/vite`, `vitest`.

Scripts: `dev: vite dev`, `build: vite build`, `deploy: vite build && wrangler deploy`,
`preview: vite build && wrangler dev`, `sync:prices: node scripts/sync-prices.mjs`,
`test: vitest run`.

## Deploy

`wrangler.jsonc` shaped from the official `tanstack-start` scaffold
(`pnpm create cloudflare@latest --framework=tanstack-start`, used as reference, not
committed), with `name = "llm-price-calculator"`, no `assets` key (the plugin generates
it), custom domain unchanged.

## Verification

- `normalizeModels` unit tests over a trimmed checked-in fixture: provider mapping,
  variant dropping, non-text dropping, zero-price dropping, name stripping when the
  brand prefix differs, tier row generation with `<=`/`>`, off-peak override ignoring,
  4dp rounding, dedupe, provider ordering, the <20 guard, per-provider backfill.
- `vite build` clean; `wrangler dev` smoke: `/` renders 200+ rows, `/api` returns 190+
  entries with `X-Price-Source: upstream`.
- Spot-check five prices (one per original provider) against provider pricing pages and
  report discrepancies.

## Known risk

OpenRouter lists its own rates. For models with provider-specific discounts, or
long-context tiers not expressed as `min_prompt_tokens` overrides, numbers can drift
from the provider's own page. The current list was hand-entered from provider pages, so
some rows will change price on day one. That is expected, not a regression.

## Left to the builder

TanStack Start route conventions and Cloudflare plugin config (bootstrap from the
official scaffold), Tailwind v4 wiring under Vite, and whether `next-themes` survives
outside Next (fallback: a 20-line custom theme provider).
