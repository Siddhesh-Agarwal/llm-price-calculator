import { QueryClientProvider } from "@tanstack/react-query";
import { createRootRoute, HeadContent, Scripts } from "@tanstack/react-router";
import type * as React from "react";

import Footer from "@/components/Footer";
import Header from "@/components/Header";
import { getQueryClient } from "@/lib/query-client";
import appCss from "@/styles.css?url";

const SITE_URL = "https://llmprice.siddhesh.cc/";
const SITE_TITLE = "LLM Price Calculator";
const SITE_DESCRIPTION =
  "Compare per-million-token API prices across OpenAI, Claude, Google and more, in any currency.";

const THEME_INIT_SCRIPT = `(function(){try{var s=localStorage.getItem('theme');var d=window.matchMedia('(prefers-color-scheme: dark)').matches;var t=(s==='dark'||s==='light')?s:(d?'dark':'light');document.documentElement.classList.add(t);document.documentElement.style.colorScheme=t}catch(e){}})();`;

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: SITE_TITLE },
      { name: "description", content: SITE_DESCRIPTION },
      { name: "author", content: "Siddhesh Agarwal" },
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: SITE_TITLE },
      { property: "og:title", content: SITE_TITLE },
      { property: "og:description", content: SITE_DESCRIPTION },
      { property: "og:url", content: SITE_URL },
      { property: "og:image", content: `${SITE_URL}og.png` },
      { property: "og:locale", content: "en_US" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: SITE_TITLE },
      { name: "twitter:description", content: SITE_DESCRIPTION },
      { name: "twitter:creator", content: "Siddhesh Agarwal" },
      { name: "twitter:site", content: "@Siddhesh0205" },
      { name: "twitter:image", content: `${SITE_URL}og.png` },
    ],
    links: [
      { rel: "canonical", href: SITE_URL },
      { rel: "stylesheet", href: appCss },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      {
        rel: "preconnect",
        href: "https://fonts.gstatic.com",
        crossOrigin: "anonymous",
      },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600&display=swap",
      },
    ],
  }),
  shellComponent: RootDocument,
});

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: static theme bootstrap, no user input */}
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <HeadContent />
      </head>
      <body
        className="antialiased bg-background"
        suppressContentEditableWarning
      >
        <QueryClientProvider client={getQueryClient()}>
          <Header />
          {children}
          <Footer />
        </QueryClientProvider>
        <Scripts />
      </body>
    </html>
  );
}
