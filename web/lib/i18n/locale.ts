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

export const siteLocale = resolveLocale(process.env.NEXT_PUBLIC_SITE_LOCALE)
export const contentLocale = process.env.NEXT_PUBLIC_CONTENT_LOCALE
  ? resolveLocale(process.env.NEXT_PUBLIC_CONTENT_LOCALE)
  : siteLocale
