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
- A small copy button next to the model name copies the id to the clipboard and shows a
  tick while the copy is fresh.
- No visible id text, no second line, no layout change: the row stays 44px tall.

## Approaches

- **A — id shown under the name, with a copy button (rejected by the owner).** Most
  discoverable, but needs a taller row, which breaks the fixed 44px height the Compare
  pinning uses.
- **B — invisible, tooltip-only copy on the name cell (chosen first, then revised).**
  Zero layout change, zero risk to pinning, but no visible feedback, especially on touch.
- **C — a small icon button next to the name (current).** The name is plain text again;
  a 20px button in the same cell shows a copy icon, flips to a green tick for ~1.2s on
  success (and an X on failure). Same row height, visible on touch, one icon of extra
  width per row.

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

- Model cell renders the truncated model name (with `title={model}`) followed by a 20px
  icon `<button>`; `title="Copy model id"`, `aria-label="<model>. Copy model id <id>"`.
  If the row has no id (stale payload), the name renders alone with no button.
- `onClick` / Enter / Space → `navigator.clipboard.writeText(id)`.
- The button shows a copy icon when idle, a green tick while copied (~1.2s), and an X on
  failure; the tooltip reads `Copy model id`, `Copied`, or `Copy failed`, and a visually
  hidden `aria-live="polite"` region announces the same for screen readers. Row height
  and truncation are unchanged.
- Clipboard API needs a secure context (HTTPS or localhost); both are true in
  production and in `pnpm dev`. No fallback (`execCommand`) is added.
- Global search keeps matching provider + model and additionally matches the id, so
  `openai/` finds the row.

## Not included

- No visible id column, no toast.
- No id in the "Compare" pinning key.
- No change to sorting.

## Verification

- `pnpm typecheck`, `pnpm lint`, `pnpm build`.
- `/api` body spot-check: every model has `id`, tier rows share their id.
- Snapshot check: `jq 'all(.models[]; has("id"))'` is true.
- Manual: click the copy button → clipboard has the id, icon turns to a tick for ~1.2s;
  Enter on a focused button does the same; search `openai/` filters correctly.
