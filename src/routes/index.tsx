import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { ArrowUpRight, Search, TriangleAlert } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import LoadingSkeleton from "@/components/LoadingSkeleton";
import NumberInput from "@/components/NumberInput";
import PriceTable from "@/components/PriceTableLayout";
import SelectField from "@/components/SelectField";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import type { PriceResponse } from "@/lib/models-payload";
import { PROVIDERS } from "@/lib/prices";
import type { IOUnits, ProviderDetails, Unit } from "@/types/util";

const UNIT_OPTIONS = ["Tokens", "Words", "Characters"] as const;
const PROVIDER_OPTIONS = [
  "All",
  ...PROVIDERS.map((provider) => provider.label),
] as const;

type ProvidersResponse = {
  models: ProviderDetails[];
  source: string;
  fetchedAt: string;
  partial: string[];
};

async function fetchProviders(): Promise<ProvidersResponse> {
  const response = await fetch("/api");
  if (!response.ok) throw new Error("Failed to fetch providers");

  const payload = (await response.json()) as PriceResponse;
  if (!Array.isArray(payload.models)) {
    throw new Error("Malformed provider response");
  }

  const headerPartial = (response.headers.get("X-Price-Partial") ?? "")
    .split(",")
    .filter(Boolean);

  return {
    models: payload.models,
    source: response.headers.get("X-Price-Source") ?? "upstream",
    fetchedAt:
      payload.fetchedAt ??
      response.headers.get("X-Prices-Fetched-At") ??
      new Date().toISOString(),
    partial: Array.isArray(payload.partial) ? payload.partial : headerPartial,
  };
}

async function fetchCurrencyRates(): Promise<{
  date: string;
  usd: { [key: string]: number };
}> {
  const response = await fetch(
    "https://latest.currency-api.pages.dev/v1/currencies/usd.json",
  );
  if (!response.ok) throw new Error("Failed to fetch currency rates");
  return response.json();
}

export const Route = createFileRoute("/")({
  component: App,
});

function App() {
  const [unit, setUnit] = useState<Unit>("Tokens");
  const [ioUnits, setIOUnits] = useState<IOUnits>({
    inputUnits: 1000000,
    outputUnits: 1000000,
    numberOfCalls: 1,
  });
  const [currency, setCurrency] = useState<string>("USD");
  const [providerFilter, setProviderFilter] = useState<string>("All");
  const [search, setSearch] = useState<string>("");

  const updateInputUnits = useCallback((inputUnits: number) => {
    setIOUnits((prev) => ({ ...prev, inputUnits }));
  }, []);

  const updateOutputUnits = useCallback((outputUnits: number) => {
    setIOUnits((prev) => ({ ...prev, outputUnits }));
  }, []);

  const updateNumberOfCalls = useCallback((numberOfCalls: number) => {
    setIOUnits((prev) => ({ ...prev, numberOfCalls }));
  }, []);

  const {
    data: providersResponse,
    isLoading: isLoadingProviders,
    isError: isProviderError,
    error: providerError,
  } = useQuery({
    queryKey: ["providers"],
    queryFn: fetchProviders,
    staleTime: 10 * 60 * 1000,
  });

  const providers = providersResponse?.models ?? [];
  const pricesAsOf = providersResponse?.fetchedAt
    ? new Intl.DateTimeFormat("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZoneName: "short",
      }).format(new Date(providersResponse.fetchedAt))
    : undefined;
  const isCachedPrices = providersResponse?.source === "snapshot";
  const partialProviders = providersResponse?.partial ?? [];

  const providerCount = useMemo(
    () => new Set(providers.map((provider) => provider.name)).size,
    [providers],
  );

  const {
    data: currencyData,
    isLoading: isLoadingCurrency,
    isError: isCurrencyError,
    error: currencyError,
  } = useQuery({
    queryKey: ["currencyRates"],
    queryFn: fetchCurrencyRates,
    staleTime: 60 * 60 * 1000,
  });

  const allowedCurrencies = useMemo(() => {
    if (!currencyData?.usd) return ["USD"];

    const additionalCurrencies = Object.keys(currencyData.usd)
      .map((key: string) => key.toUpperCase())
      .filter((curr) => curr !== "USD");

    return ["USD", ...additionalCurrencies];
  }, [currencyData]);

  const conversionRate = useMemo(() => {
    if (currency === "USD") return 1;
    if (!currencyData?.usd) return 1;

    const rate = currencyData.usd[currency.toLowerCase()];
    return typeof rate === "number" && rate > 0 ? rate : 1;
  }, [currency, currencyData]);

  const isLoading =
    isLoadingProviders || (currency !== "USD" && isLoadingCurrency);
  const hasError = isProviderError || isCurrencyError;

  const errorMessage = useMemo(() => {
    if (isProviderError && providerError) {
      return `Provider Error: ${providerError.message}`;
    }
    if (isCurrencyError && currencyError) {
      return `Currency Error: ${currencyError.message}`;
    }
    return undefined;
  }, [isProviderError, isCurrencyError, providerError, currencyError]);

  const handleCurrencyChange = useCallback(
    (newCurrency: string) => {
      if (allowedCurrencies.includes(newCurrency)) {
        setCurrency(newCurrency);
      } else {
        setCurrency("USD");
      }
    },
    [allowedCurrencies],
  );

  return (
    <div className="flex min-h-dvh flex-col">
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 sm:px-6">
        <section className="pt-10 pb-8 sm:pt-14">
          <h1 className="max-w-3xl text-balance text-4xl font-semibold leading-[1.06] tracking-tight sm:text-5xl">
            Know what your tokens cost.
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground">
            Set your usage, compare models side by side, and see what a run
            costs before you ship.
          </p>
        </section>

        <section
          aria-labelledby="usage-heading"
          className="overflow-hidden rounded-lg border border-border bg-card"
        >
          <div className="border-b border-border px-4 py-3 sm:px-5">
            <h2 id="usage-heading" className="text-sm font-semibold">
              Usage
            </h2>
          </div>

          <div className="grid grid-cols-2 gap-3 p-4 sm:gap-4 sm:p-5 lg:grid-cols-4">
            <NumberInput
              label="Input"
              suffix={unit.toLowerCase()}
              value={ioUnits.inputUnits}
              onChange={updateInputUnits}
              min={0}
            />
            <NumberInput
              label="Output"
              suffix={unit.toLowerCase()}
              value={ioUnits.outputUnits}
              onChange={updateOutputUnits}
              min={0}
            />
            <NumberInput
              label="Calls"
              suffix={ioUnits.numberOfCalls === 1 ? "call" : "calls"}
              value={ioUnits.numberOfCalls}
              onChange={updateNumberOfCalls}
              min={1}
            />
            <SelectField
              label="Measured in"
              value={unit}
              onChange={(value) => setUnit(value as Unit)}
              options={UNIT_OPTIONS}
            />
          </div>

          <p className="border-t border-border bg-muted/50 px-4 py-2.5 text-xs text-muted-foreground sm:px-5">
            Estimates use published per-million-token prices.
          </p>
        </section>

        <section aria-labelledby="results-heading" className="mt-10 md:mt-14">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
            <div>
              <h2
                id="results-heading"
                className="text-lg font-semibold tracking-tight"
              >
                Costs
              </h2>
              <p className="mt-0.5 text-sm text-muted-foreground">
                {providers.length > 0
                  ? `${providers.length} models across ${providerCount} providers`
                  : "Shared per-million-token prices"}
              </p>
            </div>
            {pricesAsOf ? (
              <p className="text-xs text-muted-foreground">
                Prices as of {pricesAsOf}
              </p>
            ) : null}
          </div>

          {isCachedPrices || partialProviders.length > 0 ? (
            <Alert className="mb-4 border-border bg-muted/60 text-foreground [&>svg]:text-foreground">
              <TriangleAlert className="size-4" />
              <AlertTitle>Cached prices</AlertTitle>
              <AlertDescription>
                Live prices are unavailable, so cached prices from{" "}
                {pricesAsOf ?? "an earlier sync"} are shown
                {partialProviders.length > 0
                  ? `. Partial data for ${partialProviders.join(", ")}`
                  : ""}
                .
              </AlertDescription>
            </Alert>
          ) : null}

          <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-[9rem_11rem_minmax(0,1fr)]">
            <SelectField
              label="Currency"
              value={currency}
              onChange={handleCurrencyChange}
              options={allowedCurrencies}
            />
            <SelectField
              label="Provider"
              value={providerFilter}
              onChange={setProviderFilter}
              options={PROVIDER_OPTIONS}
            />
            <div className="min-w-0">
              <label
                htmlFor="model-search"
                className="mb-2 block text-xs font-medium text-muted-foreground"
              >
                Search
              </label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  id="model-search"
                  placeholder="Model or provider"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  className="h-10 rounded-md border-input bg-background pl-9 shadow-none focus-visible:border-ring focus-visible:ring-ring/25 dark:bg-background"
                />
              </div>
            </div>
          </div>

          {isLoading ? (
            <LoadingSkeleton />
          ) : hasError ? (
            <Alert variant="destructive">
              <AlertTitle>Error</AlertTitle>
              <AlertDescription>{errorMessage}</AlertDescription>
            </Alert>
          ) : (
            <PriceTable
              providers={providers}
              unit={unit}
              currency={currency}
              ioUnits={ioUnits}
              conversionRate={conversionRate}
              providerFilter={providerFilter === "All" ? "" : providerFilter}
              globalFilter={search}
            />
          )}
        </section>

        <div className="mt-10 flex flex-col items-start gap-3 border-t border-border py-6 sm:flex-row sm:items-center sm:justify-between md:mt-14">
          <p className="text-sm font-medium">Public API</p>
          <a
            href="/api"
            target="_blank"
            rel="noopener noreferrer"
            className="group inline-flex items-center gap-2 text-sm"
          >
            <code className="rounded-md border border-border bg-muted px-1.5 py-0.5 font-mono text-xs">
              GET /api
            </code>
            <span className="text-muted-foreground transition-colors group-hover:text-foreground">
              JSON, no key required
            </span>
            <ArrowUpRight
              className="size-3.5 text-muted-foreground transition-colors group-hover:text-foreground"
              aria-hidden="true"
            />
          </a>
        </div>
      </main>
    </div>
  );
}
