import { useMemo } from "react";
import { formatCost } from "@/lib/utils";
import type { PriceTableFields, PriceTableProps } from "@/types/util";
import { getColumns } from "./Columns";
import { DataTable } from "./ui/data-table";

const PRECISION = 3;
const TOKEN_CONVERSION_RATES = {
  Words: 1.333,
  Characters: 0.4,
  Tokens: 1,
} as const;

export default function PriceTable({
  providers,
  unit,
  currency,
  ioUnits,
  conversionRate,
  providerFilter = "",
  globalFilter = "",
}: PriceTableProps) {
  const { inputUnits, outputUnits, numberOfCalls } = ioUnits;
  const columns = getColumns(currency);

  const tableData: PriceTableFields[] = useMemo(() => {
    if (!providers || providers.length === 0) return [];

    const tokensPerUnit = TOKEN_CONVERSION_RATES[unit];
    const visibleProviders = providerFilter
      ? providers.filter((provider) => provider.name === providerFilter)
      : providers;

    return visibleProviders.map((provider) => {
      const baseCostMultiplier = tokensPerUnit * conversionRate * numberOfCalls;
      const inputCost =
        provider.price.inputCostInDollarsPerMillionTokens *
        inputUnits *
        baseCostMultiplier;
      const outputCost =
        provider.price.outputCostInDollarsPerMillionTokens *
        outputUnits *
        baseCostMultiplier;

      return {
        provider: provider.name,
        model: provider.model,
        inputCost: formatCost(inputCost, PRECISION),
        outputCost: formatCost(outputCost, PRECISION),
        totalCost: formatCost(inputCost + outputCost, PRECISION),
      };
    });
  }, [
    providers,
    unit,
    inputUnits,
    outputUnits,
    numberOfCalls,
    conversionRate,
    providerFilter,
  ]);

  return (
    <DataTable columns={columns} data={tableData} globalFilter={globalFilter} />
  );
}
