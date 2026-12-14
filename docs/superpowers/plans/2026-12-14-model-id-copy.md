# Model IDs + Copy-on-Click Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Carry the OpenRouter model id through the data pipeline and let a click on the model name copy it, with no visible change to the table.

**Architecture:** `ProviderDetails` gains `id`, populated from `RawModel.id` in both normalizers (TS and the snapshot script) and persisted into the committed snapshot. The table row copies it into `PriceTableFields`, and the model cell becomes a button that writes the id to the clipboard and reports success through its tooltip and an `aria-live` announcement.

**Tech Stack:** TanStack Start/Table, React 19, TypeScript, Tailwind v4, plain Node for the sync script.

**Spec:** `docs/superpowers/specs/2026-12-14-model-id-copy-design.md`

## Global Constraints

- No visible id text, no extra column, no second line: rows stay 44px tall (`HEADER_HEIGHT`/`ROW_HEIGHT` in `src/components/ui/data-table.tsx` must not change).
- Tier rows (`(<= 200K)` / `(> 200K)`) share their upstream id; `rowKey` stays `${provider}::${model}` so they remain distinct.
- The id is the raw OpenRouter id, verbatim (e.g. `openai/gpt-4.1`, `azure/gpt-realtime-2.1-2026-07-07`).
- Clipboard access assumes a secure context; no `execCommand` fallback.
- There is no test framework in this repo. Verification is `pnpm typecheck`, `pnpm lint`, `pnpm build`, data assertions, and manual browser checks.

## Review Focus

- Upstream row whose id contains `:` (batch/free) is already dropped before rows are built; the id must not leak into a row.
- Snapshot served while upstream is down still has ids (otherwise copy silently fails for every row).
- Model name that truncates at 9rem on mobile is still fully copyable and still truncates (button must not widen the cell or wrap).
- Clicking a tier row copies the parent id, not a tier-suffixed string.
- Clipboard rejection (permissions denied, non-secure context) leaves the page usable and shows `Copy failed`, never an unhandled rejection.

---

### Task 1: Put `id` on the data pipeline, the snapshot, and `/api`

**Files:**
- Modify: `src/types/util.ts` (`ProviderDetails`, `PriceTableFields`)
- Modify: `src/lib/prices.ts:118-131`
- Modify: `scripts/sync-prices.mjs:42-104`
- Modify: `README.md` (Public API section)
- Regenerate: `src/data/models.snapshot.json`

**Interfaces:**
- Consumes: `RawModel.id: string` (already parsed from upstream).
- Produces: `ProviderDetails = { id: string; name: Provider; model: string; price: Pricing }`; `PriceTableFields` gains `id: string`. Every `/api` model object carries `id`.

- [ ] **Step 1: Add the field to the types**

In `src/types/util.ts`, add `id: string;` as the first member of `ProviderDetails` and of `PriceTableFields`. Run `pnpm typecheck`; expect errors only where rows are constructed (`normalizeModels`, `PriceTableLayout`) — that is the compiler listing the call sites to fix.

- [ ] **Step 2: Populate it in `normalizeModels`**

In `src/lib/prices.ts`, in the `rows.push({...})` inside the `entries` loop, add `id: model.id,` next to `name: providerLabel`. Leave dedupe (`provider` + display name) and sorting untouched.

- [ ] **Step 3: Mirror it in the snapshot script**

In `scripts/sync-prices.mjs`, add `id: model.id,` to the `rows.push({...})` in the same position. The script must stay byte-for-byte equivalent in behaviour to `prices.ts`.

- [ ] **Step 4: Regenerate the snapshot**

Run: `pnpm sync:prices`
Expected: `wrote <N> models to .../src/data/models.snapshot.json` with `N >= 20`.

Then verify every entry has an id and tier rows share theirs:

```bash
node --input-type=module -e "
import fs from 'node:fs';
const { models } = JSON.parse(fs.readFileSync('src/data/models.snapshot.json', 'utf8'));
const missing = models.filter((m) => typeof m.id !== 'string' || !m.id.includes('/'));
console.log('models:', models.length, 'missing id:', missing.length);
const tiers = models.filter((m) => /\(\s*[<>]=? /.test(m.model));
console.log('tier rows:', tiers.length, tiers.slice(0, 2).map((m) => m.id));
"
```
Expected: `missing id: 0`; tier rows print ids that are the parent model's id (same value for the `<=` and `>` rows of one model), with no tier suffix.

- [ ] **Step 5: Add the UI call site (compile fix only)**

In `src/components/PriceTableLayout.tsx`, add `id: provider.id,` to the object returned by the `visibleProviders.map(...)`. No behaviour change. `pnpm typecheck` now passes.

- [ ] **Step 6: Document the field**

In `README.md`, add `"id": "openai/gpt-6.3-astra",` to the `/api` example object, and one sentence in the "Public API" prose: each model carries its OpenRouter id alongside its display name, and token-tier rows share their parent's id.

- [ ] **Step 7: Verify**

Run: `pnpm typecheck && pnpm lint`
Expected: both exit 0.

- [ ] **Step 8: Commit**

```bash
git add src/types/util.ts src/lib/prices.ts scripts/sync-prices.mjs src/data/models.snapshot.json src/components/PriceTableLayout.tsx README.md
git commit -m "feat: carry OpenRouter model id through the price pipeline"
```

---

### Task 2: Copy the id by clicking the model name

**Files:**
- Modify: `src/components/Columns.tsx` (model column cell)
- Modify: `src/components/ui/data-table.tsx:133-142` (global filter)

**Interfaces:**
- Consumes: `PriceTableFields.id: string` from Task 1.
- Produces: nothing for later tasks.

- [ ] **Step 1: Add the copy cell component**

In `src/components/Columns.tsx`, add a `ModelNameButton` component above `getColumns`:

```tsx
type CopyStatus = "idle" | "copied" | "failed";
const COPY_FEEDBACK_MS = 1200;

function ModelNameButton({ id, model }: { id: string; model: string }) { ... }
```

Behaviour the body must have:
- `useState<CopyStatus>("idle")` plus a `useRef<number | undefined>` for the reset timer; clear the timer on unmount (`useEffect` cleanup).
- On activation: clear the pending timer, `await navigator.clipboard.writeText(id)`, set `"copied"`; on rejection set `"failed"` (no rethrow); then set a `window.setTimeout` back to `"idle"` after `COPY_FEEDBACK_MS`.
- Render a `<button type="button">` with the existing truncation classes moved onto it (`inline-block max-w-[9rem] truncate text-left align-middle sm:max-w-[13rem] lg:max-w-[24rem]`) plus `cursor-copy` and a focus-visible ring (`focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50`). Tooltip is `Copied` / `Copy failed` / `Copy model id` by status. `aria-label={`Copy model id: ${id}`}`.
- Put the screen-reader announcement in a sibling visually hidden span, not inside the button, so the button's `aria-label` does not suppress it: wrap button + `<span aria-live="polite" className="sr-only">` in an `inline-flex` span.

- [ ] **Step 2: Use it in the model cell**

Replace the model cell body with `<ModelNameButton id={data.row.original.id} model={data.row.original.model} />`. Keep `title`-on-hover removal (the button's title replaces it), sorting, and the accessor key as-is.

- [ ] **Step 3: Make search match the id**

In `src/components/ui/data-table.tsx`, extend the `row.original` cast in `globalFilterFn` to `{ provider?: string; model?: string; id?: string }` and append ` ${original.id ?? ""}` to the searched string.

- [ ] **Step 4: Verify**

Run: `pnpm typecheck && pnpm lint && pnpm build`
Expected: all exit 0.

Run `pnpm dev` in the background, then:
- `curl -s localhost:3000/api | node --input-type=module -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{const m=JSON.parse(s).models;console.log(m.length, m.every(x=>typeof x.id==='string'))})"` → prints a count and `true`.
- In the browser at `localhost:3000`: hovering a model name shows `Copy model id`; clicking it puts e.g. `openai/gpt-4.1` in the clipboard and the tooltip reads `Copied`; the row stays 44px tall and the Compare checkbox still pins rows; typing `openai/` in Search filters to OpenAI rows; a tier row copies the parent id.

- [ ] **Step 5: Commit**

```bash
git add src/components/Columns.tsx src/components/ui/data-table.tsx
git commit -m "feat: copy model id from the model name cell"
```
