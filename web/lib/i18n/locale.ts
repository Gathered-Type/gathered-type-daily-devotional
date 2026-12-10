function resolveLocale(input: string | undefined) {
  const [tag] = Intl.getCanonicalLocales(input?.trim() || "en")
  const locale = new Intl.Locale(tag)
  const regional = locale.maximize()
  const direction = /^(Arab|Hebr|Adlm|Nkoo|Rohg|Samr|Syrc|Thaa)$/.test(regional.script ?? "") ? "rtl" : "ltr"

  return {
    tag,
    language: locale.language,
    direction,
    openGraph: `${locale.language}_${regional.region ?? "001"}`,
    numberingSystem: locale.numberingSystem ?? (locale.language === "km" ? "khmr" : undefined),
  } as const
}

// Next.js compiles `process.env.NEXT_PUBLIC_*` into a build. A lookup by name
// stays a start-up read on the server, so one build serves any site. The browser
// has no environment, so the root layout hands it the same values in
// `window.__readerLocale` before any component loads.
const startupSetting = (name: string) => process.env[name]

export const localeSettings: { site?: string; content?: string } = typeof window === "undefined"
  ? { site: startupSetting("NEXT_PUBLIC_SITE_LOCALE"), content: startupSetting("NEXT_PUBLIC_CONTENT_LOCALE") }
  : window.__readerLocale ?? {}

export const siteLocale = resolveLocale(localeSettings.site)
export const contentLocale = localeSettings.content?.trim() ? resolveLocale(localeSettings.content) : siteLocale
