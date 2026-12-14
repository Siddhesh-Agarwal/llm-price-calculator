import type { ColumnDef, SortingState } from "@tanstack/react-table";
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table";
import { Check, ListChecks } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

// Header and rows both use h-11 (44px), so pinned rows can compute sticky
// offsets without measuring the DOM.
const HEADER_HEIGHT = 44;
const ROW_HEIGHT = 44;

interface DataTableProps<TData, TValue> {
  columns: ColumnDef<TData, TValue>[];
  data: TData[];
  getRowId: (row: TData) => string;
  getRowLabel: (row: TData) => string;
  globalFilter?: string;
  initialSorting?: SortingState;
}

export function DataTable<TData, TValue>({
  columns,
  data,
  getRowId,
  getRowLabel,
  globalFilter = "",
  initialSorting = [],
}: DataTableProps<TData, TValue>) {
  const [sorting, setSorting] = useState<SortingState>(initialSorting);
  const [compared, setCompared] = useState<Set<string>>(() => new Set());

  const toggleCompared = useCallback((id: string) => {
    setCompared((previous) => {
      const next = new Set(previous);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  const clearCompared = useCallback(() => setCompared(new Set()), []);

  const compareColumn = useMemo<ColumnDef<TData, unknown>>(
    () => ({
      id: "compare",
      enableSorting: false,
      header: () => (
        <button
          type="button"
          onClick={clearCompared}
          disabled={compared.size === 0}
          title={
            compared.size > 0
              ? "Clear compared rows"
              : "Mark rows to pin them to the top"
          }
          aria-label={
            compared.size > 0 ? "Clear compared rows" : "Compare rows"
          }
          className="flex items-center gap-1 text-xs font-medium text-muted-foreground enabled:hover:text-foreground disabled:cursor-default"
        >
          <ListChecks className="size-3.5 sm:hidden" aria-hidden="true" />
          <span className="hidden sm:inline">Compare</span>
          {compared.size > 0 ? (
            <span className="hidden text-foreground sm:inline">
              ({compared.size})
            </span>
          ) : null}
        </button>
      ),
      cell: ({ row }) => {
        const id = getRowId(row.original);
        const checked = compared.has(id);

        return (
          <label className="relative flex size-4 cursor-pointer items-center justify-center">
            <input
              type="checkbox"
              checked={checked}
              onChange={() => toggleCompared(id)}
              aria-label={`${
                checked ? "Remove from comparison" : "Add to comparison"
              }: ${getRowLabel(row.original)}`}
              className="peer sr-only"
            />
            <span
              aria-hidden="true"
              className={cn(
                "flex size-4 items-center justify-center rounded-[3px] border transition-colors peer-focus-visible:ring-[3px] peer-focus-visible:ring-ring/50",
                checked
                  ? "border-foreground bg-foreground text-background"
                  : "border-muted-foreground/50 bg-background hover:border-foreground",
              )}
            >
              {checked ? <Check className="size-3" strokeWidth={3} /> : null}
            </span>
          </label>
        );
      },
    }),
    [compared, getRowId, getRowLabel, toggleCompared, clearCompared],
  );

  const allColumns = useMemo(
    () => [compareColumn, ...columns] as ColumnDef<TData, TValue>[],
    [compareColumn, columns],
  );

  const table = useReactTable({
    data,
    columns: allColumns,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    onSortingChange: setSorting,
    getSortedRowModel: getSortedRowModel(),
    globalFilterFn: (row, _columnId, filterValue) => {
      const needle = String(filterValue ?? "")
        .trim()
        .toLowerCase();
      if (!needle) return true;
      const original = row.original as {
        provider?: string;
        model?: string;
        id?: string;
      };
      return `${original.provider ?? ""} ${original.model ?? ""} ${original.id ?? ""}`
        .toLowerCase()
        .includes(needle);
    },
    state: {
      sorting,
      globalFilter,
    },
  });

  const sortedRows = table.getRowModel().rows;
  const rows = useMemo(() => {
    if (compared.size === 0) return sortedRows;

    const pinned: typeof sortedRows = [];
    const rest: typeof sortedRows = [];
    for (const row of sortedRows) {
      if (compared.has(getRowId(row.original))) {
        pinned.push(row);
      } else {
        rest.push(row);
      }
    }
    return [...pinned, ...rest];
  }, [sortedRows, compared, getRowId]);

  const pinnedIndexes = useMemo(() => {
    const indexes = new Map<string, number>();
    let next = 0;
    for (const row of rows) {
      const id = getRowId(row.original);
      if (compared.has(id)) {
        indexes.set(id, next);
        next += 1;
      }
    }
    return indexes;
  }, [rows, compared, getRowId]);

  return (
    <div className="max-h-[70vh] overflow-auto rounded-lg border border-border bg-card">
      <Table>
        <TableHeader className="sticky top-0 z-10 bg-muted">
          {table.getHeaderGroups().map((headerGroup) => (
            <TableRow
              key={headerGroup.id}
              className="border-0 bg-muted hover:bg-muted"
            >
              {headerGroup.headers.map((header) => {
                const meta = header.column.columnDef.meta as
                  | { className?: string }
                  | undefined;
                const sorted = header.column.getIsSorted();
                return (
                  <TableHead
                    key={header.id}
                    aria-sort={
                      !header.column.getCanSort()
                        ? undefined
                        : sorted === "asc"
                          ? "ascending"
                          : sorted === "desc"
                            ? "descending"
                            : "none"
                    }
                    className={cn(
                      "h-11 border-b border-border bg-muted px-1.5 py-0 sm:px-3",
                      meta?.className,
                    )}
                  >
                    {header.isPlaceholder
                      ? null
                      : flexRender(
                          header.column.columnDef.header,
                          header.getContext(),
                        )}
                  </TableHead>
                );
              })}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {rows.length ? (
            rows.map((row) => {
              const rowId = getRowId(row.original);
              const pinnedIndex = pinnedIndexes.get(rowId);
              const isPinned = pinnedIndex !== undefined;

              return (
                <TableRow
                  key={row.id}
                  className={cn(
                    "h-11 border-b border-border/70",
                    !isPinned && "hover:bg-muted/50",
                  )}
                >
                  {row.getVisibleCells().map((cell) => {
                    const meta = cell.column.columnDef.meta as
                      | { className?: string }
                      | undefined;
                    return (
                      <TableCell
                        key={cell.id}
                        style={
                          isPinned
                            ? {
                                top: HEADER_HEIGHT + pinnedIndex * ROW_HEIGHT,
                                backgroundColor:
                                  "color-mix(in oklab, var(--ring) 12%, var(--card))",
                              }
                            : undefined
                        }
                        className={cn(
                          "px-1.5 py-0 sm:px-3",
                          isPinned && "sticky z-[5] border-b border-border/70",
                          meta?.className,
                        )}
                      >
                        {flexRender(
                          cell.column.columnDef.cell,
                          cell.getContext(),
                        )}
                      </TableCell>
                    );
                  })}
                </TableRow>
              );
            })
          ) : (
            <TableRow className="hover:bg-transparent">
              <TableCell
                colSpan={allColumns.length}
                className="px-3 py-16 text-center"
              >
                <p className="text-sm font-medium">No models found</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Try a different search or clear the provider filter.
                </p>
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );
}
