import type { Provider, ProviderDetails } from "@/types/util";

export type RawOverride = {
  min_prompt_tokens?: number;
  prompt?: string;
  completion?: string;
};

export type RawModel = {
  id: string;
  name: string;
  architecture?: { output_modalities?: string[] };
  pricing?: {
    prompt?: string;
    completion?: string;
    overrides?: RawOverride[];
  };
};

export const PROVIDERS: ReadonlyArray<{ key: string; label: Provider }> = [
  { key: "openai", label: "OpenAI" },
  { key: "anthropic", label: "Claude" },
  { key: "google", label: "Google" },
  { key: "moonshotai", label: "Moonshot" },
  { key: "deepseek", label: "Deepseek" },
  { key: "qwen", label: "Qwen" },
  { key: "z-ai", label: "Z.ai" },
  { key: "minimax", label: "MiniMax" },
  { key: "x-ai", label: "xAI" },
  { key: "meta-llama", label: "Meta" },
  { key: "mistralai", label: "Mistral" },
];

const PROVIDER_ORDER = new Map(
  PROVIDERS.map((provider, index) => [provider.label, index]),
);

const PROVIDER_LABELS = new Map(
  PROVIDERS.map((provider) => [provider.key, provider.label]),
);

export function roundPrice(value: number): number {
  return Math.round(value * 1e4) / 1e4;
}

function toPerMillion(perToken: string | undefined): number | undefined {
  if (perToken === undefined) return undefined;
  const parsed = Number(perToken);
  if (!Number.isFinite(parsed) || parsed <= 0) return undefined;
  return parsed * 1e6;
}

function stripBrandPrefix(name: string): string {
  const separator = name.indexOf(": ");
  return separator === -1 ? name.trim() : name.slice(separator + 2).trim();
}

function thresholdLabel(minPromptTokens: number): string {
  return `${minPromptTokens / 1000}K`;
}

export function parseUpstream(payload: unknown): RawModel[] {
  const data =
    typeof payload === "object" && payload !== null
      ? (payload as { data?: unknown }).data
      : undefined;

  if (!Array.isArray(data)) {
    throw new Error("upstream payload is not a model list");
  }

  return data as RawModel[];
}

export function normalizeModels(raw: RawModel[]): ProviderDetails[] {
  const seen = new Set<string>();
  const rows: ProviderDetails[] = [];

  for (const model of raw) {
    const providerKey = model.id.split("/")[0];
    const providerLabel = PROVIDER_LABELS.get(providerKey);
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
      .filter(
        (override): override is RawOverride & { min_prompt_tokens: number } =>
          typeof override.min_prompt_tokens === "number",
      )
      .sort((a, b) => a.min_prompt_tokens - b.min_prompt_tokens);

    const entries: Array<{ model: string; input: number; output: number }> = [];

    if (tiers.length === 0) {
      entries.push({ model: baseName, input, output });
    } else {
      entries.push({
        model: `${baseName} (<= ${thresholdLabel(tiers[0].min_prompt_tokens)})`,
        input,
        output,
      });
      for (const tier of tiers) {
        entries.push({
          model: `${baseName} (> ${thresholdLabel(tier.min_prompt_tokens)})`,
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

  return sortModels(rows);
}

function sortModels(rows: ProviderDetails[]): ProviderDetails[] {
  return rows.sort((a, b) => {
    const byProvider =
      (PROVIDER_ORDER.get(a.name) ?? 0) - (PROVIDER_ORDER.get(b.name) ?? 0);
    if (byProvider !== 0) return byProvider;
    return a.model.localeCompare(b.model);
  });
}

export function mergeSnapshot(
  live: ProviderDetails[],
  snapshot: ProviderDetails[],
): { models: ProviderDetails[]; partial: string[] } {
  const present = new Set(live.map((entry) => entry.name));
  const missing = PROVIDERS.map((provider) => provider.label).filter(
    (label) => !present.has(label),
  );

  if (missing.length === 0) {
    return { models: live, partial: [] };
  }

  const backfill = snapshot.filter((entry) => missing.includes(entry.name));
  return { models: sortModels([...live, ...backfill]), partial: missing };
}

export function isHealthy(models: ProviderDetails[]): boolean {
  return models.length >= 20;
}
