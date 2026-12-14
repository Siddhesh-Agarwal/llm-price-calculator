import { ThemeButton } from "@/components/ThemeButton";
import { Icons } from "@/components/ui/icons";

export default function Header() {
  return (
    <header className="bg-background border-b border-border w-full py-2 md:py-4 mb-4 flex flex-row items-center justify-between px-4 md:px-6 shadow shadow-accent">
      <a className="font-bold text-2xl" href="/">
        LLMPrice
      </a>
      <div className="flex flex-row items-center gap-2">
        <ThemeButton />
        <a
          href="https://github.com/Siddhesh-Agarwal/llm-price-calculator"
          target="_blank"
          rel="noreferrer"
          className="hover:bg-accent py-1 px-2 rounded-lg border border-border"
        >
          <Icons.github className="w-6 h-6 rounded" aria-label="GitHub" />
        </a>
      </div>
    </header>
  );
}
