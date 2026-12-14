import type { Column, ColumnDef } from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import type { PriceTableFields, Provider } from "@/types/util";
import { Button } from "./ui/button";

const PRECISION = 3;

function providerDot(provider: Provider): string {
  switch (provider) {
    case "OpenAI":
      return "bg-[#0f0f0f] dark:bg-white";
    case "Claude":
      return "bg-[#DE7356]";
    case "Google":
      return "bg-[#4285f4]";
    case "Moonshot":
      return "bg-[#2D3250] dark:bg-[#7C7CE0]";
    case "Deepseek":
      return "bg-[#003366] dark:bg-[#4A709E]";
    case "Qwen":
      return "bg-[#615CED]";
    case "Z.ai":
      return "bg-[#3859FF]";
    case "MiniMax":
      return "bg-[#E8442E]";
    case "xAI":
      return "bg-[#55B3FF]";
  }
}

function SortHeader({
  column,
  label,
  align = "left",
}: {
  column: Column<PriceTableFields, unknown>;
  label: string;
  align?: "left" | "right";
}) {
  const sorted = column.getIsSorted();

  return (
    <div className={align === "right" ? "flex justify-end" : undefined}>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => column.toggleSorting(sorted === "asc")}
        className="-mx-2 h-7 gap-1.5 px-2 text-xs font-medium text-muted-foreground hover:bg-transparent hover:text-foreground"
      >
        {label}
        {sorted === false ? (
          <ArrowUpDown className="size-3 opacity-40" />
        ) : sorted === "asc" ? (
          <ArrowUp className="size-3" />
        ) : (
          <ArrowDown className="size-3" />
        )}
      </Button>
    </div>
  );
}

export function getColumns(currency: string) {
  return [
    {
      accessorKey: "provider",
      header: ({ column }) => <SortHeader column={column} label="Provider" />,
      cell: (data) => {
        return (
          <span className="inline-flex items-center gap-2 font-medium">
            <span
              className={`size-1.5 shrink-0 ${providerDot(data.row.original.provider)}`}
              aria-hidden="true"
            />
            {data.row.original.provider}
          </span>
        );
      },
    },
    {
      accessorKey: "model",
      header: ({ column }) => <SortHeader column={column} label="Model" />,
      cell: (data) => (
        <span
          className="inline-block max-w-[9rem] truncate align-middle sm:max-w-[13rem] lg:max-w-[24rem]"
          title={data.row.original.model}
        >
          {data.row.original.model}
        </span>
      ),
    },
    {
      accessorKey: "inputCost",
      meta: { className: "hidden sm:table-cell" },
      header: ({ column }) => (
        <SortHeader column={column} label="Input" align="right" />
      ),
      cell: (data) => (
        <div className="text-right font-mono text-sm tabular-nums text-muted-foreground">
          {formatCurrency(data.row.original.inputCost, currency, PRECISION)}
        </div>
      ),
    },
    {
      accessorKey: "outputCost",
      meta: { className: "hidden sm:table-cell" },
      header: ({ column }) => (
        <SortHeader column={column} label="Output" align="right" />
      ),
      cell: (data) => (
        <div className="text-right font-mono text-sm tabular-nums text-muted-foreground">
          {formatCurrency(data.row.original.outputCost, currency, PRECISION)}
        </div>
      ),
    },
    {
      accessorKey: "totalCost",
      header: ({ column }) => (
        <SortHeader column={column} label="Total" align="right" />
      ),
      cell: (data) => (
        <div className="text-right font-mono text-sm font-semibold tabular-nums">
          {formatCurrency(data.row.original.totalCost, currency, PRECISION)}
        </div>
      ),
    },
  ] satisfies ColumnDef<PriceTableFields>[];
}
