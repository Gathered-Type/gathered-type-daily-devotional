import type { ReactNode } from "react"
import Script from "next/script"
import { connection } from "next/server"
import "@fontsource/noto-sans-khmer/khmer-400.css"
import "@fontsource/noto-sans-khmer/khmer-700.css"
import "@/app/globals.css"

import { ThemeProvider } from "@/components/theme-provider"
import { SiteHeader } from "@/components/site-header"
import { SiteFooter } from "@/components/site-footer"
import { BackToTop } from "@/components/back-to-top"
import { constructMetadata } from "@/lib/metadata"
import { siteConfig } from "@/lib/site-config"
import { localeSettings, siteLocale } from "@/lib/i18n/locale"

export const metadata = constructMetadata()

const inlineJson = (value: unknown) => JSON.stringify(value).replaceAll("<", "\\u003c")

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Render every page when it is requested. A build then holds no page, so it
  // carries no site's content or settings and one build can serve any site.
  await connection()
  const gaId = siteConfig.gaId

  return (
    <html lang={siteLocale.tag} dir={siteLocale.direction} suppressHydrationWarning>
      <body className="font-sans">
        <Script id="reader-locale" strategy="beforeInteractive">
          {`window.__readerLocale = ${inlineJson(localeSettings)};`}
        </Script>
        {gaId && (
          <>
            <Script id="ga-setup" strategy="lazyOnload">
              {`window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              gtag('js', new Date());
              gtag('config', ${inlineJson(gaId)});`}
            </Script>
            <Script src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`} strategy="lazyOnload" />
          </>
        )}
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false} disableTransitionOnChange>
          <div className="relative flex min-h-screen flex-col">
            <SiteHeader name={siteConfig.name} logo={siteConfig.logo} />
            <div className="flex-1">{children}</div>
            <SiteFooter />
            <BackToTop />
          </div>
        </ThemeProvider>
      </body>
    </html>
  )
}
