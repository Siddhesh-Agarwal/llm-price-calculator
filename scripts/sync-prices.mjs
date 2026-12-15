// Writes src/data/models.snapshot.json so the app still renders when
// OpenRouter is unreachable. Run manually with `pnpm sync:prices`.
// This mirrors src/lib/prices.ts; that file cannot be imported from plain
// Node because it uses TypeScript path aliases and type-only imports.

import { writeFile } from "node:fs/promises";

const UPSTREAM_URL = "https://openrouter.ai/api/v1/models";
const OUTPUT = new URL("../src/data/models.snapshot.json", import.meta.url);

const PROVIDERS = [
  ["openai", "OpenAI"],
  ["anthropic", "Claude"],
  ["google", "Google"],
  ["moonshotai", "Moonshot"],
  ["deepseek", "Deepseek"],
  ["qwen", "Qwen"],
  ["z-ai", "Z.ai"],
  ["minimax", "MiniMax"],
  ["x-ai", "xAI"],
  ["meta-llama", "Meta"],
  ["mistralai", "Mistral"],
];

const PROVIDER_LABELS = new Map(PROVIDERS);
const PROVIDER_ORDER = new Map(
  PROVIDERS.map(([, label], index) => [label, index]),
);

const roundPrice = (value) => Math.round(value * 1e4) / 1e4;

function toPerMillion(perToken) {
  if (perToken === undefined) return undefined;
  const parsed = Number(perToken);
  if (!Number.isFinite(parsed) || parsed <= 0) return undefined;
  return parsed * 1e6;
}

function stripBrandPrefix(name) {
  const separator = name.indexOf(": ");
  return separator === -1 ? name.trim() : name.slice(separator + 2).trim();
}

function normalizeModels(raw) {
  const seen = new Set();
  const rows = [];

  for (const model of raw) {
    const providerLabel = PROVIDER_LABELS.get(model.id.split("/")[0]);
    if (!providerLabel) continue;
    if (model.id.includes(":")) continue;
    if (!(model.architecture?.output_modalities ?? []).includes("text"))
      continue;

    const input = toPerMillion(model.pricing?.prompt);
    const output = toPerMillion(model.pricing?.completion);
    if (input === undefined || output === undefined) continue;

    const baseName = stripBrandPrefix(model.name);
    if (baseName.length === 0) continue;

    const tiers = (model.pricing?.overrides ?? [])
      .filter((override) => typeof override.min_prompt_tokens === "number")
      .sort((a, b) => a.min_prompt_tokens - b.min_prompt_tokens);

    const entries = [];
    if (tiers.length === 0) {
      entries.push({ model: baseName, input, output });
    } else {
      const threshold = (value) => `${value / 1000}K`;
      entries.push({
        model: `${baseName} (<= ${threshold(tiers[0].min_prompt_tokens)})`,
        input,
        output,
      });
      for (const tier of tiers) {
        entries.push({
          model: `${baseName} (> ${threshold(tier.min_prompt_tokens)})`,
          input: toPerMillion(tier.prompt) ?? input,
          output: toPerMillion(tier.completion) ?? output,
        });
      }
    }

    for (const entry of entries) {
      const identity = `${providerLabel}\u0000${entry.model}`;
      if (seen.has(identity)) continue;
      seen.add(identity);
      rows.push({
        id: model.id,
        name: providerLabel,
        model: entry.model,
        price: {
          inputCostInDollarsPerMillionTokens: roundPrice(entry.input),
          outputCostInDollarsPerMillionTokens: roundPrice(entry.output),
        },
      });
    }
  }

  return rows.sort((a, b) => {
    const byProvider =
      (PROVIDER_ORDER.get(a.name) ?? 0) - (PROVIDER_ORDER.get(b.name) ?? 0);
    if (byProvider !== 0) return byProvider;
    return a.model.localeCompare(b.model);
  });
}

const response = await fetch(UPSTREAM_URL, {
  headers: { accept: "application/json" },
});
if (!response.ok) throw new Error(`upstream responded ${response.status}`);

const raw = await response.json();
if (!Array.isArray(raw?.data))
  throw new Error("upstream payload is not a model list");
const models = normalizeModels(raw.data);
if (models.length < 20) {
  throw new Error(
    `refusing to write ${models.length} models, upstream looks broken`,
  );
}

const payload = { fetchedAt: new Date().toISOString(), models };
await writeFile(OUTPUT, `${JSON.stringify(payload, null, 2)}\n`);

console.log(`wrote ${models.length} models to ${OUTPUT.pathname}`);
