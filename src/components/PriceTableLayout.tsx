import { useMemo } from "react";
import type { PriceTableFields, PriceTableProps } from "@/types/util";
import { getColumns } from "./Columns";
import { DataTable } from "./ui/data-table";

const TOKEN_CONVERSION_RATES = {
  Words: 1.333,
  Characters: 0.4,
  Tokens: 1,
} as const;

const rowKey = (row: PriceTableFields) => `${row.provider}::${row.model}`;
const rowLabel = (row: PriceTableFields) => `${row.model} by ${row.provider}`;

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
  const columns = useMemo(() => getColumns(currency), [currency]);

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
        id: provider.id,
        provider: provider.name,
        model: provider.model,
        inputCost,
        outputCost,
        totalCost: inputCost + outputCost,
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
    <DataTable
      columns={columns}
      data={tableData}
      getRowId={rowKey}
      getRowLabel={rowLabel}
      globalFilter={globalFilter}
      initialSorting={[{ id: "totalCost", desc: false }]}
    />
  );
}
