import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useMemo, useState } from "react";
import LoadingSkeleton from "@/components/LoadingSkeleton";
import NumberInput from "@/components/NumberInput";
import PriceTable from "@/components/PriceTableLayout";
import SelectField from "@/components/SelectField";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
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

  const models: ProviderDetails[] = await response.json();
  return {
    models,
    source: response.headers.get("X-Price-Source") ?? "upstream",
    fetchedAt:
      response.headers.get("X-Prices-Fetched-At") ?? new Date().toISOString(),
    partial: (response.headers.get("X-Price-Partial") ?? "")
      .split(",")
      .filter(Boolean),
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
    ? new Date(providersResponse.fetchedAt).toLocaleString()
    : undefined;
  const isCachedPrices = providersResponse?.source === "snapshot";
  const partialProviders = providersResponse?.partial ?? [];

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
    const baseCurrencies = ["USD"];

    if (!currencyData?.usd) return baseCurrencies;

    try {
      const additionalCurrencies = Object.keys(currencyData.usd)
        .map((key: string) => key.toUpperCase())
        .filter((curr) => curr !== "USD");

      return [...baseCurrencies, ...additionalCurrencies];
    } catch (error) {
      console.error("Error processing currency data:", error);
      return baseCurrencies;
    }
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
    <div className="min-h-screen flex flex-col items-center justify-start">
      <main className="container mx-auto px-4">
        <p className="mb-4 text-justify px-2">
          This calculator helps you estimate the cost of using various language
          models. It calculates the cost based on the number of input and output
          tokens along with the number of calls you make. The cost is calculated
          in the currency of your choice. The input cost, output cost, and total
          cost are calculated for each provider.
        </p>
        <p className="mb-4 text-justify px-2">
          To access the public API, please visit:{" "}
          <a
            href="/api"
            className="text-blue-500 hover:underline"
            target="_blank"
            rel="noopener noreferrer"
          >
            <code className="font-mono bg-accent px-0.5">/api</code>
          </a>
        </p>

        {pricesAsOf ? (
          <p className="mb-2 px-2 text-sm text-muted-foreground">
            Prices as of {pricesAsOf}
          </p>
        ) : null}

        {isCachedPrices || partialProviders.length > 0 ? (
          <Alert className="mb-4 border-amber-500 bg-amber-50 text-amber-900 dark:bg-amber-950 dark:text-amber-100">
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

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-2">
          <NumberInput
            label={`Input ${unit}`}
            value={ioUnits.inputUnits}
            onChange={updateInputUnits}
            min={0}
          />
          <NumberInput
            label={`Output ${unit}`}
            value={ioUnits.outputUnits}
            onChange={updateOutputUnits}
            min={0}
          />
          <NumberInput
            label="Number of Calls"
            value={ioUnits.numberOfCalls}
            onChange={updateNumberOfCalls}
            min={1}
          />
        </div>

        <div className="flex flex-row gap-2 md:gap-4 p-2">
          <SelectField
            label="Currency"
            value={currency}
            onChange={handleCurrencyChange}
            options={allowedCurrencies}
          />
          <SelectField
            label="Input Unit"
            value={unit}
            onChange={(val) => setUnit(val as Unit)}
            options={UNIT_OPTIONS}
          />
        </div>

        <div className="flex flex-col gap-2 md:flex-row md:items-end md:gap-4 p-2">
          <SelectField
            label="Provider"
            value={providerFilter}
            onChange={setProviderFilter}
            options={PROVIDER_OPTIONS}
          />
          <div className="flex-1">
            <Input
              placeholder="Search model or provider"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              aria-label="Search model or provider"
            />
          </div>
        </div>

        {isLoading ? (
          <LoadingSkeleton />
        ) : hasError ? (
          <Alert variant={"destructive"}>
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
      </main>
    </div>
  );
}
