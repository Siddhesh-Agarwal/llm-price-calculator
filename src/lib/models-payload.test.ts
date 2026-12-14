import { describe, expect, it } from "vitest";
import { fromPricePayload, toPricePayload } from "@/lib/models-payload";
import type { ProviderDetails } from "@/types/util";

const models: ProviderDetails[] = [
  {
    name: "Moonshot",
    model: "Kimi K3",
    price: {
      inputCostInDollarsPerMillionTokens: 1.5,
      outputCostInDollarsPerMillionTokens: 6,
    },
  },
];

describe("price payload cache round trip", () => {
  it("keeps the partial provider list", () => {
    const payload = toPricePayload(models, "2026-01-01T00:00:00.000Z", [
      "Moonshot",
    ]);
    const restored = fromPricePayload(JSON.parse(JSON.stringify(payload)));

    expect(restored?.partial).toEqual(["Moonshot"]);
    expect(restored?.fetchedAt).toBe("2026-01-01T00:00:00.000Z");
    expect(restored?.models).toHaveLength(1);
  });

  it("defaults partial to an empty list", () => {
    const restored = fromPricePayload({
      fetchedAt: "2026-01-01T00:00:00.000Z",
      models,
    });

    expect(restored?.partial).toEqual([]);
  });

  it("rejects a cached value with no model list", () => {
    expect(fromPricePayload({ fetchedAt: "2026-01-01T00:00:00.000Z" })).toBe(
      undefined,
    );
    expect(fromPricePayload("nope")).toBe(undefined);
    expect(fromPricePayload(null)).toBe(undefined);
  });
});
