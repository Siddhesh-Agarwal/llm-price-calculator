export default function Footer() {
  return (
    <footer className="w-full border-t border-border">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-1 px-4 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p className="text-sm text-muted-foreground">
          Built by{" "}
          <a
            href="https://siddhesh.cc"
            target="_blank"
            rel="noreferrer"
            className="font-medium text-foreground underline decoration-border underline-offset-4 transition-colors hover:decoration-foreground"
          >
            Siddhesh Agarwal
          </a>
        </p>
        <p className="text-xs text-muted-foreground">
          Prices are estimates, not invoices.
        </p>
      </div>
    </footer>
  );
}
