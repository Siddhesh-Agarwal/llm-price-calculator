import type { ProviderDetails } from "@/types/util";

export type PricePayload = {
  fetchedAt: string;
  models: ProviderDetails[];
  partial: string[];
};

export type PriceResponse = {
  fetchedAt: string;
  models: ProviderDetails[];
  partial?: string[];
};

export function toPricePayload(
  models: ProviderDetails[],
  fetchedAt: string,
  partial: string[] = [],
): PricePayload {
  return { fetchedAt, models, partial };
}

/**
 * Public `/api` body. Mirrors the committed snapshot (`fetchedAt` + `models`)
 * and only adds `partial` when a provider was backfilled from the snapshot.
 */
export function toPriceResponse(payload: PricePayload): PriceResponse {
  const partial = payload.partial ?? [];
  return partial.length > 0
    ? { fetchedAt: payload.fetchedAt, models: payload.models, partial }
    : { fetchedAt: payload.fetchedAt, models: payload.models };
}

export function fromPricePayload(value: unknown): PricePayload | undefined {
  if (typeof value !== "object" || value === null) return undefined;

  const { fetchedAt, models, partial } = value as Partial<PricePayload>;
  if (typeof fetchedAt !== "string" || !Array.isArray(models)) return undefined;
  if (
    !models.every(
      (entry) =>
        typeof entry === "object" &&
        entry !== null &&
        typeof (entry as { id?: unknown }).id === "string" &&
        (entry as { id: string }).id.length > 0,
    )
  ) {
    return undefined;
  }

  return {
    fetchedAt,
    models,
    partial: Array.isArray(partial)
      ? partial.filter((entry): entry is string => typeof entry === "string")
      : [],
  };
}
