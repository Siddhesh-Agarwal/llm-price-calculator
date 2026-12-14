import {
  HeadContent,
  Scripts,
  createRootRoute,
} from '@tanstack/react-router'
import type * as React from 'react'

import appCss from '@/styles.css?url'

const SITE_URL = 'https://llmprice.siddhesh.cc/'
const SITE_TITLE = 'LLM Price Calculator'
const SITE_DESCRIPTION = 'A Simple No-Nonsense LLM Price Calculator'

const THEME_INIT_SCRIPT = `(function(){try{var m=window.matchMedia('(prefers-color-scheme: dark)').matches;document.documentElement.classList.add(m?'dark':'light');document.documentElement.style.colorScheme=m?'dark':'light'}catch(e){}})();`

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: SITE_TITLE },
      { name: 'description', content: SITE_DESCRIPTION },
      { name: 'author', content: 'Siddhesh Agarwal' },
      { property: 'og:type', content: 'website' },
      { property: 'og:site_name', content: SITE_TITLE },
      { property: 'og:title', content: SITE_TITLE },
      { property: 'og:description', content: SITE_DESCRIPTION },
      { property: 'og:url', content: SITE_URL },
      { property: 'og:image', content: `${SITE_URL}og.png` },
      { property: 'og:locale', content: 'en_US' },
      { name: 'twitter:card', content: 'summary_large_image' },
      { name: 'twitter:title', content: SITE_TITLE },
      { name: 'twitter:description', content: SITE_DESCRIPTION },
      { name: 'twitter:creator', content: 'Siddhesh Agarwal' },
      { name: 'twitter:site', content: '@Siddhesh0205' },
      { name: 'twitter:image', content: `${SITE_URL}og.png` },
    ],
    links: [
      { rel: 'canonical', href: SITE_URL },
      { rel: 'stylesheet', href: appCss },
    ],
  }),
  shellComponent: RootDocument,
})

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <HeadContent />
      </head>
      <body className="antialiased bg-background">
        {children}
        <Scripts />
      </body>
    </html>
  )
}
