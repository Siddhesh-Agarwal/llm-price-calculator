import { ThemeButton } from "@/components/ThemeButton";
import { Icons } from "@/components/ui/icons";

export default function Header() {
  return (
    <header className="sticky top-0 z-40 w-full border-b border-border bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 md:h-16">
        <a href="/" className="flex items-center gap-2.5">
          <span className="size-2 bg-foreground" aria-hidden="true" />
          <span className="text-lg font-semibold tracking-tight md:text-xl">
            LLMPrice
          </span>
        </a>
        <div className="flex items-center gap-1">
          <ThemeButton />
          <a
            href="https://github.com/Siddhesh-Agarwal/llm-price-calculator"
            target="_blank"
            rel="noreferrer"
            className="flex size-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
            aria-label="View source on GitHub"
          >
            <Icons.github className="size-5" aria-hidden="true" />
          </a>
        </div>
      </div>
    </header>
  );
}
