import { Skeleton } from "./ui/skeleton";

const ROWS = Array.from({ length: 8 }, (_, index) => index);

export default function LoadingSkeleton() {
  return (
    <div
      className="overflow-hidden rounded-lg border border-border bg-card"
      aria-busy="true"
    >
      <div className="flex h-11 items-center gap-6 border-b border-border bg-muted/50 px-3">
        <Skeleton className="h-2.5 w-16 rounded-sm" />
        <Skeleton className="h-2.5 w-24 rounded-sm" />
        <Skeleton className="ml-auto h-2.5 w-12 rounded-sm" />
        <Skeleton className="h-2.5 w-12 rounded-sm" />
        <Skeleton className="h-2.5 w-14 rounded-sm" />
      </div>
      <div>
        {ROWS.map((row) => (
          <div
            key={row}
            className="flex h-11 items-center gap-6 border-b border-border/70 px-3 last:border-0"
          >
            <Skeleton className="h-2.5 w-20 rounded-sm" />
            <Skeleton className="h-2.5 w-full max-w-64 rounded-sm" />
            <Skeleton className="ml-auto h-2.5 w-12 rounded-sm" />
            <Skeleton className="h-2.5 w-12 rounded-sm" />
            <Skeleton className="h-2.5 w-16 rounded-sm" />
          </div>
        ))}
      </div>
      <span className="sr-only">Loading prices</span>
    </div>
  );
}
