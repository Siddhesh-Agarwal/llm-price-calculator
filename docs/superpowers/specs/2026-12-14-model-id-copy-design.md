# Model IDs and copy-on-click

Date: 2026-12-14
Status: approved

## Intent

Rows currently show only a display name (`GPT-4.1`). People who want to call a model
through OpenRouter need its id (`openai/gpt-4.1`, `azure/gpt-realtime-2.1-2026-07-07`)
and have to go find it. Carry the upstream id through the pipeline and let a click on
the model name copy it.

## What it covers

- Add `id` to `ProviderDetails`, the `/api` response, the snapshot, and the table row.
- Clicking (or keyboard-activating) the model name copies the id to the clipboard.
- No visible id text, no second line, no layout change: the affordance is the cell's
  hover tooltip.

## Approaches

- **A — id shown under the name, with a copy icon (rejected by the owner).** Most
  discoverable, but needs a taller row, which breaks the fixed 44px height the Compare
  pinning uses.
- **B — invisible, tooltip-only copy (chosen).** Zero layout change, zero risk to
  pinning. The model name becomes a button with `title="Copy model id"`; the tooltip is
  the only hint.

## Pipeline

- `PriceTableFields` (`src/types/util.ts`): add `id: string`.
- `ProviderDetails`: add `id: string` — the raw OpenRouter model id.
- `normalizeModels` (`src/lib/prices.ts`): pass `model.id` onto every generated entry.
  Tier rows (`Gemini 4 Hydrogen (<= 200K)` / `(> 200K)`) are two rows sharing one id.
- `scripts/sync-prices.mjs`: same change (it mirrors `prices.ts`), then run
  `pnpm sync:prices` so the committed snapshot carries ids; verify all entries have one.
- `/api` (`src/routes/api.ts`, `src/lib/models-payload.ts`): the id rides along in
  `models[]`; no shape changes beyond the new field. README example and the Public API
  section updated.
- `PriceTableLayout`: map `provider.id` onto the row. `rowKey` stays `provider::model`
  so tier rows remain distinct.

## Copy behaviour

- Model cell renders a `<button>` (not a bare `<span>`) wrapping the existing truncated
  name; `title="Copy model id"`, `aria-label="Copy model id: <id>"`.
- `onClick` / Enter / Space → `navigator.clipboard.writeText(id)`.
- Feedback without visible text: the tooltip title flips to `Copied` for ~1.2s, then
  back; on failure, `Copy failed`. A visually hidden `aria-live="polite"` region
  announces the same for screen readers. Row height, truncation and column widths are
  unchanged.
- Clipboard API needs a secure context (HTTPS or localhost); both are true in
  production and in `pnpm dev`. No fallback (`execCommand`) is added.
- Global search keeps matching provider + model and additionally matches the id, so
  `openai/` finds the row.

## Not included

- No visible id column, no per-row copy button, no toast.
- No visible success/failure feedback on touch devices: the tooltip is the only cue, so a
  tap copies silently (owner chose tooltip-only). Failures are announced to screen
  readers only.
- No id in the "Compare" pinning key.
- No change to sorting.

## Verification

- `pnpm typecheck`, `pnpm lint`, `pnpm build`.
- `/api` body spot-check: every model has `id`, tier rows share their id.
- Snapshot check: `jq 'all(.models[]; has("id"))'` is true.
- Manual: click a name → clipboard has the id, tooltip shows `Copied`; Enter on a
  focused name does the same; search `openai/` filters correctly.
