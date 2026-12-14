# Live LLM Prices on TanStack Start — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the hardcoded model list with prices fetched live from OpenRouter, and move the app from Next.js/open-next to TanStack Start on Cloudflare Workers.

**Architecture:** A TanStack Start server route `/api` fetches `https://openrouter.ai/api/v1/models`, normalizes it to the app's existing `{name, model, price}` shape (~195 models, ~235 rows after tier splits), and caches the normalized payload in `caches.default` for one hour. A committed snapshot covers upstream failure, with a per-provider backfill so one missing provider cannot silently vanish. The browser keeps calling `/api`.

**Tech Stack:** TanStack Start 1.170 + TanStack Router 1.171, Vite 8, `@cloudflare/vite-plugin`, React 19, Tailwind v4 via `@tailwindcss/vite`, TanStack Table 8, TanStack Query 5, Vitest 5.

**Spec:** `docs/superpowers/specs/2026-12-14-live-prices-tanstack-start-design.md`

## Global Constraints

- Package manager: pnpm. Node 20+.
- Cloudflare worker name: `llm-price-calculator` (the current `wrangler.toml` says `my-app` — must not survive).
- `/api` response shape is frozen: `[{ name, model, price: { inputCostInDollarsPerMillionTokens, outputCostInDollarsPerMillionTokens } }]`.
- Provider set, in this display order: `OpenAI`, `Claude`, `Google`, `Moonshot`, `Deepseek`, `Qwen`, `Z.ai`, `MiniMax`, `xAI`.
- Provider colours: existing five unchanged; Qwen `#615CED`, Z.ai `#3859FF`, MiniMax `#E8442E`, xAI `#55B3FF`.
- Canonical origin: `https://llmprice.siddhesh.cc/`. Header wordmark: `LLMPrice`.
- Do not upgrade `@tanstack/react-table` to v9 — the existing `DataTable` is written against v8.
- Pin versions to the official scaffold: `@tanstack/react-start 1.170.1`, `@tanstack/react-router 1.171.0`, `vite ^8.0.0`, `@vitejs/plugin-react ^6.0.1`, `@cloudflare/vite-plugin ^1.26.0`, `tailwindcss ^4.1.18`, `@tailwindcss/vite ^4.1.18`, `typescript ^6.0.2`, `wrangler ^4.70.0`, `vitest ^5.1.2`.
- TypeScript `strict` is on; no `any` in `src/lib/prices.ts`.
- No new runtime dependency beyond the list above. No cron, no KV/R2/D1.

## Review Focus

1. A model with missing or `"0"` pricing must be dropped, never rendered as a `$0.000` row a user might trust.
2. A display name with no `": "` in it must survive stripping as-is, not become an empty string.
3. A renamed upstream provider prefix (`moonshotai` → something else) must trigger per-provider backfill, not silently remove nine rows.
4. A model with two `min_prompt_tokens` tiers must produce three rows, base labelled `<=` the lowest threshold.
5. An upstream response that is HTML or truncated JSON must fall through to the snapshot, never a 500.

---

### Task 1: Scaffold TanStack Start + Cloudflare, retire the Next build

**Files:**
- Create: `vite.config.ts`, `src/router.tsx`, `src/routes/__root.tsx`, `src/routes/index.tsx`, `wrangler.jsonc`, `vitest.config.ts`
- Modify: `package.json`, `tsconfig.json`, `.gitignore`
- Delete: `wrangler.toml`, `next.config.ts`, `open-next.config.ts`, `postcss.config.mjs`, `cloudflare-env.d.ts`, `tsconfig` Next plugin entry

**Interfaces:**
- Consumes: nothing.
- Produces: a working `pnpm dev` / `pnpm build` / `pnpm deploy` on the Cloudflare Vite plugin; `src/routes/__root.tsx` exports `Route` with `shellComponent`; `src/router.tsx` exports `getRouter()`.

- [ ] **Step 1: Install the new toolchain and remove the old one**

```bash
pnpm remove next @opennextjs/cloudflare eslint-config-next @tailwindcss/postcss
pnpm add @tanstack/react-start@1.170.1 @tanstack/react-router@1.171.0 @tanstack/react-query@^5.90.2 @tanstack/react-table@^8.21.3 tailwindcss@^4.1.18 @tailwindcss/vite@^4.1.18
pnpm add -D vite@^8.0.0 @vitejs/plugin-react@^6.0.1 @cloudflare/vite-plugin@^1.26.0 typescript@^6.0.2 wrangler@^4.70.0 vitest@^5.1.2
```

- [ ] **Step 2: Write `vite.config.ts`**

Order matters — `cloudflare()` first, `tanstackStart()` after it. No devtools plugins.

```ts
import { defineConfig } from 'vite'
import { cloudflare } from '@cloudflare/vite-plugin'
import tailwindcss from '@tailwindcss/vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import viteReact from '@vitejs/plugin-react'

export default defineConfig({
  resolve: { tsconfigPaths: true },
  plugins: [
    cloudflare({ viteEnvironment: { name: 'ssr' } }),
    tailwindcss(),
    tanstackStart(),
    viteReact(),
  ],
})
```

- [ ] **Step 3: Write `wrangler.jsonc` and delete `wrangler.toml`**

```jsonc
{
  "$schema": "node_modules/wrangler/config-schema.json",
  "name": "llm-price-calculator",
  "compatibility_date": "2026-01-01",
  "compatibility_flags": ["nodejs_compat"],
  "main": "@tanstack/react-start/server-entry"
}
```

No `assets` key — the plugin generates it. Delete `wrangler.toml` in the same step.

- [ ] **Step 4: Rewrite `tsconfig.json`**

Copy the scaffold's shape: `target ES2022`, `moduleResolution bundler`, `jsx react-jsx`, `noEmit`, `strict`, `verbatimModuleSyntax`, `skipLibCheck`, `noUnusedLocals`, `noUnusedParameters`, `lib ["ES2022","DOM","DOM.Iterable"]`, `types ["vite/client"]`, `resolveJsonModule: true`, paths `{ "#/*": ["./src/*"], "@/*": ["./src/*"] }`, include `["**/*.ts","**/*.tsx"]`. Drop the Next plugin entry.

- [ ] **Step 5: Write `src/router.tsx` and `src/routes/__root.tsx`**

`src/router.tsx` is the scaffold's `getRouter()` verbatim (`routeTree` from `./routeTree.gen`, `scrollRestoration: true`, `defaultPreload: 'intent'`, plus the `Register` module declaration).

`src/routes/__root.tsx` uses `createRootRoute({ head, shellComponent })` with `HeadContent` and `Scripts`, imports `src/styles.css?url` for the stylesheet link, sets title `LLM Price Calculator`, description `A Simple No-Nonsense LLM Price Calculator`, `og:url`/canonical `https://llmprice.siddhesh.cc/`, and inlines this theme boot script (system preference only — there is no toggle in the app):

```js
(function(){try{var m=window.matchMedia('(prefers-color-scheme: dark)').matches;document.documentElement.classList.add(m?'dark':'light');document.documentElement.style.colorScheme=m?'dark':'light'}catch(e){}})()
```

Body renders `<Header /> {children} <Footer />`. Do not render devtools.

- [ ] **Step 6: Placeholder route and smoke build**

`src/routes/index.tsx` for now: `createFileRoute('/')({ component: () => <main className="container mx-auto px-4"><h1>LLMPrice</h1></main> })`.

```bash
pnpm build            # expect: clean build, no Next warnings
pnpm dlx wrangler dev --port 8787   # expect: 200 on http://localhost:8787/, page shows LLMPrice
```

- [ ] **Step 7: Add `.output/`, `.wrangler/`, `.tanstack/`, `src/routeTree.gen.ts` to `.gitignore`, then commit**

```bash
git add -A
git commit -m "build: replace next/open-next with tanstack start on cloudflare workers"
```

---

### Task 2: Port the UI onto TanStack Start

**Files:**
- Create: `src/components/**` (moved from `components/`), `src/lib/utils.ts` (moved), `src/types/util.ts` (moved), `src/styles.css` (from `app/globals.css`), `src/lib/query-client.ts`
- Modify: `src/routes/index.tsx`, `src/routes/__root.tsx`, `src/types/util.ts`, `src/components/Columns.tsx`
- Keep `app/page.tsx` and friends in place until Task 6

**Interfaces:**
- Consumes: `getRouter()`/root route from Task 1.
- Produces: `src/types/util.ts` exporting `Provider`, `ProviderDetails`, `Pricing`, `IOUnits`, `PriceTableProps` with `Provider = "OpenAI" | "Claude" | "Google" | "Moonshot" | "Deepseek" | "Qwen" | "Z.ai" | "MiniMax" | "xAI"`; `src/components/Columns.tsx` exporting `columns`; `src/lib/query-client.ts` exporting `getQueryClient(): QueryClient`; `src/lib/utils.ts` exporting `cn` and `formatCost(cost: number, precision: number): string`.

- [ ] **Step 1: Move components, types, utils, styles**

`components/` → `src/components/`, `lib/utils.ts` → `src/lib/utils.ts`, `types/util.ts` → `src/types/util.ts`, `app/globals.css` → `src/styles.css`. Rewrite `@/` imports unchanged (the tsconfig path keeps them working). Drop `"use client"` directives — TanStack Start has no directive requirement.

- [ ] **Step 2: Extend the `Provider` union and colours**

Add the four providers to the union in `src/types/util.ts` and add switch cases in `src/components/Columns.tsx`'s `providerColor`: `Qwen` → `text-[#615CED]`, `Z.ai` → `text-[#3859FF]`, `MiniMax` → `text-[#E8442E]`, `xAI` → `text-[#55B3FF]`. The switch is exhaustive, so TypeScript will fail the build until all four are added.

- [ ] **Step 3: Port the page**

`src/routes/index.tsx`: the body of `app/page.tsx` verbatim — state for `unit`, `ioUnits`, `currency`, the two `useQuery` calls (`/api` and the currency API), skeleton, error alert, `PriceTable` — with `fetchProviders()` changed to return `Promise<ProviderDetails[]>` from `/api`. Keep `UC`/`formatCost` behaviour identical. `getQueryClient()` runs in the browser only:

```ts
let browserClient: QueryClient | undefined
export function getQueryClient(): QueryClient {
  if (typeof window === 'undefined') return new QueryClient()
  return (browserClient ??= new QueryClient({ defaultOptions: { queries: { staleTime: 300_000, gcTime: 600_000, refetchOnWindowFocus: false } } }))
}
```

The page's intro copy keeps pointing at `/api`. Replace `next/link` with `<Link to="/">` from `@tanstack/react-router` in `Header`, and `next/image` with a plain `<img>`.

- [ ] **Step 4: Verify rendering and commit**

```bash
pnpm build && pnpm dlx wrangler dev --port 8787
# expect: page renders header, inputs, currency select; table area shows the error alert (no /api yet)
git add -A && git commit -m "feat: port calculator ui to tanstack start"
```

---

### Task 3: `normalizeModels` with tests

**Files:**
- Create: `src/lib/prices.ts`, `src/data/openrouter.fixture.json`, `src/lib/prices.test.ts`, `vitest.config.ts`
- Modify: `package.json` (add `"test": "vitest run"`)

**Interfaces:**
- Consumes: `ProviderDetails`, `Provider` from `src/types/util.ts`.
- Produces:
  - `PROVIDERS: ReadonlyArray<{ key: string; label: Provider }>` in display order.
  - `normalizeModels(raw: RawModel[]): ProviderDetails[]`
  - `isHealthy(models: ProviderDetails[]): boolean` — `models.length >= 20`.
  - `roundPrice(value: number): number` — 4 dp.
  - `type RawModel = { id: string; name: string; architecture?: { output_modalities?: string[] }; pricing?: { prompt?: string; completion?: string; overrides?: Array<{ min_prompt_tokens?: number; prompt?: string; completion?: string }> } }`

- [ ] **Step 1: Write `vitest.config.ts`**

Separate config so the Cloudflare plugin never runs under test:

```ts
import { defineConfig } from 'vitest/config'
export default defineConfig({ test: { environment: 'node', include: ['src/**/*.test.ts'] } })
```

- [ ] **Step 2: Write the fixture**

`src/data/openrouter.fixture.json` — an array of 12 raw entries exactly as OpenRouter sends them, with these ids and properties:

| id | name | output_modalities | prompt | completion | overrides |
|---|---|---|---|---|---|
| `openai/gpt-6.3-astra` | `OpenAI: GPT-6.3 Astra` | `["text"]` | `0.000008` | `0.00004` | `[{min_prompt_tokens: 272000, prompt: "0.000016", completion: "0.00006"}]` |
| `openai/gpt-6.3-astra:batch` | `OpenAI: GPT-6.3 Astra` | `["text"]` | `0.000004` | `0.00002` | — |
| `openai/gpt-free:free` | `OpenAI: GPT Free` | `["text"]` | `0` | `0` | — |
| `openai/gpt-zero` | `OpenAI: GPT Zero` | `["text"]` | `0` | `0` | — |
| `google/gemini-4-hydrogen` | `Google: Gemini 4 Hydrogen` | `["text","image"]` | `0.0000015` | `0.000006` | — |
| `google/gemini-image-only` | `Google: Gemini Image` | `["image"]` | `0.000001` | `0.000002` | — |
| `google/gemini-3.8-flash` | `Gemini 3.8 Flash` | `["text"]` | `0.000000825` | `0.0000033` | — |
| `minimax/minimax-m4` | `MiniMax: MiniMax M4` | `["text"]` | `0.0000008` | `0.000004` | `[{min_prompt_tokens: 200000, prompt: "0.0000016", completion: "0.000008"}]` |
| `x-ai/grok-4.7` | `SpaceXSI: Grok 4.7` | `["text"]` | `0.000002` | `0.00001` | `[{utc_days: "1-5", utc_start: 0, utc_end: 8, prompt: "0.000001", completion: "0.000005"}]` |
| `deepseek/deepseek-chat` | `DeepSeek: DeepSeek Chat` | `["text"]` | `0.00000032` | `0.0000011` | — |
| `z-ai/glm-5.4-tiers` | `Z.ai: GLM 5.4 Tiers` | `["text"]` | `0.000001` | `0.000004` | `[{min_prompt_tokens: 100000, prompt: "0.000002", completion: "0.000008"},{min_prompt_tokens: 500000, prompt: "0.000004", completion: "0.000016"}]` |
| `mistralai/mistral-large-4-0` | `Mistral: Mistral Large 4` | `["text"]` | `0.0000007` | `0.0000021` | — |

- [ ] **Step 3: Write the failing tests**

`src/lib/prices.test.ts`, one `it` per behaviour, asserting exact values:

- `keeps only the nine supported providers` — `mistralai/mistral-large-4-0` absent.
- `drops colon variants` — no id with `:batch` or `:free` survives (assert by count of Openai entries).
- `drops models that cannot emit text` — `Gemini Image` absent.
- `drops zero-priced models` — no entry with a 0 input or output cost.
- `converts per-token to per-million` — `GPT-6.3 Astra` input `8`, output `40`.
- `rounds to four decimals` — `Gemini 3.8 Flash` input `0.825`, output `3.3`.
- `strips the brand prefix` — `Grok 4.7`, not `SpaceXSI: Grok 4.7`.
- `keeps a name with no brand prefix` — `Gemini 3.8 Flash` stays `Gemini 3.8 Flash`.
- `splits token tiers into labelled rows` — `MiniMax M4 (<= 200K)` at `0.8`/`4` and `MiniMax M4 (> 200K)` at `1.6`/`8`.
- `emits every tier sorted ascending` — three `GLM 5.4 Tiers` rows: `(<= 100K)`, `(> 100K)`, `(> 500K)`.
- `ignores time-window overrides` — `Grok 4.7` appears once, at `2`/`10`.
- `keeps provider display order and sorts models within it` — provider order equals `PROVIDERS` order; models within a provider ascending.
- `isHealthy is false below twenty rows` and `true at twenty`.

- [ ] **Step 4: Run to confirm failure**

Run: `pnpm test`
Expected: FAIL — cannot resolve `./prices`.

- [ ] **Step 5: Implement `src/lib/prices.ts`**

Provider matching on `id.split('/')[0]`. Name stripping takes everything after the first `": "` when present, otherwise the whole name (Review Focus 2). Prices from `Number(pricing.prompt) * 1e6` through `roundPrice`. Tier rows only for overrides where `typeof min_prompt_tokens === 'number'` (Review Focus 1 for the price guard, Review Focus 4 for multiple tiers). Dedupe on `(name, model)`, then sort.

- [ ] **Step 6: Run tests, then commit**

```bash
pnpm test        # expect: 13 passing
git add src/lib/prices.ts src/lib/prices.test.ts src/data/openrouter.fixture.json vitest.config.ts package.json
git commit -m "feat: normalize openrouter catalog into provider price rows"
```

---

### Task 4: `/api` route, cache, guards, snapshot

**Files:**
- Create: `src/routes/api.ts`, `src/data/models.snapshot.json`, `scripts/sync-prices.mjs`
- Modify: `package.json` (add `"sync:prices": "node scripts/sync-prices.mjs"`), `src/lib/prices.ts` (add `mergeSnapshot`), `src/lib/prices.test.ts`

**Interfaces:**
- Consumes: `normalizeModels`, `isHealthy`, `PROVIDERS`.
- Produces:
  - `mergeSnapshot(live: ProviderDetails[], snapshot: ProviderDetails[]): { models: ProviderDetails[]; partial: string[] }` — for every provider in `PROVIDERS` with zero rows in `live`, splice in that provider's rows from `snapshot` in display order and record its label in `partial`.
  - `GET /api` returning `ProviderDetails[]` with headers `X-Price-Source: upstream | snapshot`, `X-Prices-Fetched-At: <ISO>`, `X-Price-Partial: <comma list, only when non-empty>`.
  - `scripts/sync-prices.mjs` writing `src/data/models.snapshot.json` as `{ fetchedAt, models }`.

- [ ] **Step 1: Write `mergeSnapshot` tests (failing)**

- `backfills a single missing provider` — live has no Moonshot rows, snapshot has two: result contains those two, in `PROVIDERS` order, `partial === ["Moonshot"]`.
- `leaves live data untouched when every provider is present` — `partial` is `[]` and length is unchanged.

Run: `pnpm test` — expect FAIL.

- [ ] **Step 2: Implement `mergeSnapshot`**

Run: `pnpm test` — expect PASS.

- [ ] **Step 3: Write the route**

`src/routes/api.ts` with `createFileRoute('/api')({ server: { handlers: { GET: async () => … } } })`:

1. If `typeof caches === 'undefined'`, skip caching (dev safety).
2. `caches.default.match(CACHE_KEY)` where `CACHE_KEY = 'https://llm-price.internal/v1/models'`. On hit, return the cached `{ fetchedAt, models }` as JSON with `max-age=300`.
3. Otherwise `fetch` upstream with an 8s `AbortSignal.timeout(8000)`, `await response.json()` inside try/catch (Review Focus 5). Normalize.
4. If `!isHealthy(models)`, run `mergeSnapshot(models, snapshot.models)` anyway; if the live side had nothing at all, serve the snapshot wholesale with `X-Price-Source: snapshot`.
5. On success `caches.default.put(...)` with `Cache-Control: public, max-age=3600` and a clone of the body.
6. Always set `Access-Control-Allow-Origin: *`, `Access-Control-Allow-Methods: GET`, `Content-Type: application/json`, and `Cache-Control: public, max-age=300` on our own response.

Never throw: every failure path returns the snapshot with 200, because a 500 makes the UI useless.

- [ ] **Step 4: Write `scripts/sync-prices.mjs`**

Plain Node ESM, no dependencies: fetch upstream, replicate the normalization inline (import from `src/lib/prices.ts` is not possible without a build step — accept the duplication, it is 30 lines), write `{ fetchedAt: new Date().toISOString(), models }` to `src/data/models.snapshot.json` with 2-space indent.

Run: `pnpm sync:prices`
Expected: file written, `models.length` between 180 and 260, printed to stdout.

- [ ] **Step 5: Smoke-test the route, then commit**

```bash
pnpm build && pnpm dlx wrangler dev --port 8787
curl -si localhost:8787/api | head -20
# expect: 200, X-Price-Source: upstream, X-Prices-Fetched-At present, X-Price-Partial absent
curl -s localhost:8787/api | python3 -c 'import json,sys;d=json.load(sys.stdin);print(len(d), d[0])'
# expect: ~195 entries; first is an OpenAI row with numeric costs
```

```bash
git add src/routes/api.ts src/lib/prices.ts src/lib/prices.test.ts src/data/models.snapshot.json scripts/sync-prices.mjs package.json
git commit -m "feat: serve live openrouter prices from /api with snapshot fallback"
```

---

### Task 5: Surface freshness, filters, and partial data in the UI

**Files:**
- Modify: `src/routes/index.tsx`, `src/components/PriceTableLayout.tsx`, `src/components/ui/data-table.tsx`

**Interfaces:**
- Consumes: `/api` headers from Task 4.
- Produces: `fetchProviders(): Promise<{ models: ProviderDetails[]; source: string; fetchedAt: string; partial: string[] }>`; `DataTable` gains optional props `globalFilter: string` and `providerFilter: string`; `PriceTable` gains the same two.

- [ ] **Step 1: Read headers in the query**

Return `{ models, source, fetchedAt, partial }` where `partial` is `(res.headers.get('X-Price-Partial') ?? '').split(',').filter(Boolean)` and `fetchedAt` falls back to the client's `new Date().toISOString()`.

- [ ] **Step 2: Freshness line and warning**

Under the intro paragraphs: `Prices as of {new Date(fetchedAt).toLocaleString()}`. When `source !== 'upstream'`, render the existing `Alert` component with a non-destructive amber style: `Live prices unavailable — showing cached prices from {date}`. When `partial.length > 0`, append `Partial data for {partial.join(', ')}`.

- [ ] **Step 3: Filters**

Add `getFilteredRowModel` and `globalFilterFn` (substring over `provider` + `model`) to `DataTable`'s `useReactTable` config, controlled by the new `globalFilter` prop. In `PriceTable`, filter rows by `providerFilter` before mapping to table fields (`''` = all). On the page, render a `SelectField` labelled `Provider` with `All` plus the nine labels, and an `Input` for the text search, both above the table.

- [ ] **Step 4: Verify and commit**

```bash
pnpm build && pnpm dlx wrangler dev --port 8787
# expect: 235-ish rows; typing "grok" narrows to xAI rows; Provider=Qwen narrows to 40-ish;
#         "Prices as of" shows a timestamp within the last hour
git add -A && git commit -m "feat: show price freshness, provider filter and search"
```

---

### Task 6: Remove the Next.js remnants and re-verify deployment

**Files:**
- Delete: `app/`, `next.config.ts`, `open-next.config.ts`, `postcss.config.mjs`, `cloudflare-env.d.ts`, `tailwind.config.ts` (unused under Tailwind v4 — confirm with `grep -rn "tailwind.config" .` first), `eslint.config.mjs` (replace)
- Modify: `README.md`, `package.json`, `pnpm-lock.yaml`

**Interfaces:**
- Consumes: everything above.
- Produces: a repo with one build path.

- [ ] **Step 1: Delete the leftovers and rewrite the README**

README covers: what the app is, `pnpm dev`, `pnpm build`, `pnpm deploy`, `pnpm test`, `pnpm sync:prices` (what it writes and why), and where `/api` gets its data.

- [ ] **Step 2: Restore lint**

Replace `eslint.config.mjs` with a minimal flat config using `@eslint/js` + `typescript-eslint` + `eslint-plugin-react-hooks`, or drop `lint` from the scripts if you prefer fewer moving parts. Whichever you pick, `pnpm lint` must exit 0.

- [ ] **Step 3: Full verification**

```bash
rm -rf node_modules .output .wrangler && pnpm install
pnpm test          # expect: all passing
pnpm build         # expect: clean
pnpm dlx wrangler dev --port 8787 && curl -s localhost:8787/api | head -c 200
```

- [ ] **Step 4: Commit and stop before deploying**

```bash
git add -A
git commit -m "chore: drop next.js remnants, document the new build and price sync"
```

Deploying is the owner's call: `pnpm deploy` targets worker `llm-price-calculator`. Confirm the custom domain still resolves before and after.

---

## Self-Review

- **Spec coverage:** live fetch (Task 4), normalization rules and tiers (Task 3), guards and per-provider backfill (Task 4), snapshot script (Task 4), nine providers and colours (Task 2), freshness UI and filters (Task 5), framework migration and worker rename (Tasks 1, 6), legacy rows dropped (Task 3 drops by construction — OpenRouter simply has none), `/api` shape preserved (Task 4), unit tests and smoke checks (Tasks 3–6).
- **Task right-sizing:** each task ends in a runnable build or a passing test suite; Task 1 is the only commit where the deployed app is broken (framework swap is atomic).
- **Type consistency:** `ProviderDetails` is reused from `src/types/util.ts` everywhere; `mergeSnapshot` returns `{ models, partial }` and the route reads those exact keys; `DataTable` props added in Task 5 are the same names used in `PriceTable`.
- **Review Focus mapping:** #1 → Task 3 zero-price test, #2 → Task 3 no-colon test, #3 → Task 4 backfill test, #4 → Task 3 tier test, #5 → Task 4 try/catch path.
