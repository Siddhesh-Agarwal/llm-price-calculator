import type { Column, ColumnDef } from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ArrowUpDown, Check, Copy, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { formatCurrency } from "@/lib/utils";
import type { PriceTableFields, Provider } from "@/types/util";
import { Button } from "./ui/button";

const PRECISION = 3;
const COPY_FEEDBACK_MS = 1200;

type CopyStatus = "idle" | "copied" | "failed";

const COPY_TOOLTIPS: Record<CopyStatus, string> = {
  idle: "Copy model id",
  copied: "Copied",
  failed: "Copy failed",
};

const COPY_ANNOUNCEMENTS: Record<CopyStatus, string> = {
  idle: "",
  copied: "Model id copied",
  failed: "Could not copy model id",
};

function ModelNameButton({ id, model }: { id?: string; model: string }) {
  const [status, setStatus] = useState<CopyStatus>("idle");
  const resetTimer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(resetTimer.current), []);

  async function copyId() {
    window.clearTimeout(resetTimer.current);

    try {
      await navigator.clipboard.writeText(id ?? "");
      setStatus("copied");
    } catch {
      setStatus("failed");
    }

    resetTimer.current = window.setTimeout(
      () => setStatus("idle"),
      COPY_FEEDBACK_MS,
    );
  }

  if (!id) {
    return (
      <span
        className="inline-block max-w-[9rem] truncate align-middle sm:max-w-[13rem] lg:max-w-[24rem]"
        title={model}
      >
        {model}
      </span>
    );
  }

  return (
    <span className="inline-flex max-w-full items-center gap-1">
      <span
        className="inline-block max-w-[9rem] truncate sm:max-w-[13rem] lg:max-w-[24rem]"
        title={model}
      >
        {model}
      </span>
      <button
        type="button"
        onClick={copyId}
        title={COPY_TOOLTIPS[status]}
        aria-label={`${model}. Copy model id ${id}`}
        className={
          status === "copied"
            ? "inline-flex size-5 shrink-0 items-center justify-center rounded-sm text-emerald-600 dark:text-emerald-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
            : status === "failed"
              ? "inline-flex size-5 shrink-0 items-center justify-center rounded-sm text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
              : "inline-flex size-5 shrink-0 items-center justify-center rounded-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
        }
      >
        {status === "copied" ? (
          <Check className="size-3.5" strokeWidth={2.5} aria-hidden="true" />
        ) : status === "failed" ? (
          <X className="size-3.5" aria-hidden="true" />
        ) : (
          <Copy className="size-3" aria-hidden="true" />
        )}
      </button>
      <span className="sr-only" aria-live="polite">
        {COPY_ANNOUNCEMENTS[status]}
      </span>
    </span>
  );
}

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
    case "Meta":
      return "bg-[#0081FB]";
    case "Mistral":
      return "bg-[#FA520F]";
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
        <ModelNameButton
          id={data.row.original.id}
          model={data.row.original.model}
        />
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
