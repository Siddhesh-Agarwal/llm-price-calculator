# LLM Price Calculator

A no-nonsense calculator for what a workload costs on the major LLM APIs. Pick a
provider, model, token counts and a currency; it multiplies out input and output cost
per million tokens.

Live at [llmprice.siddhesh.cc](https://llmprice.siddhesh.cc/).

## How prices stay current

Prices are **not** committed as data. `/api` fetches
[OpenRouter's model catalogue](https://openrouter.ai/api/v1/models) on demand,
normalises it into this app's `{ id, name, model, price }` shape, and caches the result in
the Cloudflare edge cache for one hour. New models appear on their own; nothing has to
be rebuilt or redeployed.

Only these providers are surfaced: OpenAI, Claude, Google, Moonshot, Deepseek, Qwen,
Z.ai, MiniMax, xAI, Meta, Mistral. Batch/free variants, non-text models and zero-priced models are
filtered out, and token-tiered pricing becomes labelled rows
(`Gemini 4 Hydrogen (<= 200K)` / `(> 200K)`).

`src/data/models.snapshot.json` is a fallback: if OpenRouter is unreachable or returns
something unrecognisable, `/api` serves the snapshot and the UI says the prices are
cached. If one provider disappears from the upstream response, only that provider falls
back, and the UI names it.

Refresh the snapshot by hand whenever you like:

```bash
pnpm sync:prices
```

## Stack

TanStack Start (React 19, Vite 8) on Cloudflare Workers via `@cloudflare/vite-plugin`,
TanStack Router, TanStack Query, TanStack Table, Tailwind CSS v4.

## Commands

```bash
pnpm install
pnpm dev        # vite dev on :3000
pnpm build      # production build into dist/
pnpm preview    # run the built worker locally on :4173
pnpm lint
pnpm deploy     # build + wrangler deploy (worker: llm-price-calculator)
```

## Public API

`GET /api` returns a snapshot-shaped payload:

```json
{
  "fetchedAt": "2026-12-14T03:53:23.217Z",
  "models": [
    {
      "id": "openai/gpt-6.3-astra",
      "name": "OpenAI",
      "model": "GPT-6.3 Astra",
      "price": {
        "inputCostInDollarsPerMillionTokens": 8,
        "outputCostInDollarsPerMillionTokens": 40
      }
    }
  ]
}
```

When one or more providers had to be backfilled from the snapshot, the body also
includes `partial: ["Provider", ...]`.

Each model carries its OpenRouter id (`id`) alongside its display name. Token-tier
rows (`(<= 200K)` / `(> 200K)`) share their parent model's id.

Response headers: `X-Price-Source` (`upstream` or `snapshot`), `X-Prices-Fetched-At`
(ISO timestamp of the upstream read), and `X-Price-Partial` (comma-separated providers
filled in from the snapshot, only when non-empty). CORS is open.
