import type { ReactNode } from "react"
import Script from "next/script"
import "@fontsource/noto-sans-khmer/khmer-400.css"
import "@fontsource/noto-sans-khmer/khmer-700.css"
import "@/app/globals.css"

import { ThemeProvider } from "@/components/theme-provider"
import { SiteHeader } from "@/components/site-header"
import { SiteFooter } from "@/components/site-footer"
import { BackToTop } from "@/components/back-to-top"
import { constructMetadata } from "@/lib/metadata"
import { siteConfig } from "@/lib/site-config"
import { siteLocale } from "@/lib/i18n/locale"

export const metadata = constructMetadata()

export default function RootLayout({ children }: { children: ReactNode }) {
  const gaId = siteConfig.gaId

  return (
    <html lang={siteLocale.tag} dir={siteLocale.direction} suppressHydrationWarning>
      <body className="font-sans">
        {gaId && (
          <>
            <Script id="ga-setup" strategy="lazyOnload">
              {`window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              gtag('js', new Date());
              gtag('config', ${JSON.stringify(gaId).replaceAll("<", "\\u003c")});`}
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
