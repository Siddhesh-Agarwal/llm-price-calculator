import type { ProviderDetails } from "@/types/util";

export type PricePayload = {
  fetchedAt: string;
  models: ProviderDetails[];
  partial: string[];
};

export function toPricePayload(
  models: ProviderDetails[],
  fetchedAt: string,
  partial: string[] = [],
): PricePayload {
  return { fetchedAt, models, partial };
}

export function fromPricePayload(value: unknown): PricePayload | undefined {
  if (typeof value !== "object" || value === null) return undefined;

  const { fetchedAt, models, partial } = value as Partial<PricePayload>;
  if (typeof fetchedAt !== "string" || !Array.isArray(models)) return undefined;

  return {
    fetchedAt,
    models,
    partial: Array.isArray(partial)
      ? partial.filter((entry): entry is string => typeof entry === "string")
      : [],
  };
}
