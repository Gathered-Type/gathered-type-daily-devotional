import type { Metadata } from "next"
import { absoluteUrl, siteConfig } from "@/lib/site-config"
import { siteLocale } from "@/lib/i18n/locale"

export function constructMetadata({
  title = siteConfig.name,
  description = siteConfig.description,
  image = siteConfig.ogImage,
  noIndex = false,
  keywords,
  path = "/",
  type = "website",
}: {
  title?: string
  description?: string
  image?: string
  noIndex?: boolean
  keywords?: string[]
  path?: string
  type?: "website" | "article"
} = {}): Metadata {
  const url = absoluteUrl(path)
  const imageUrl = absoluteUrl(image)

  return {
    title: title === siteConfig.name ? title : `${title} | ${siteConfig.name}`,
    description,
    keywords,
    icons: { icon: siteConfig.logo },
    openGraph: {
      title,
      description,
      url,
      siteName: siteConfig.name,
      images: imageUrl ? [{ url: imageUrl, alt: title }] : undefined,
      locale: siteLocale.openGraph,
      type,
    },
    twitter: {
      card: imageUrl ? "summary_large_image" : "summary",
      title,
      description,
      images: imageUrl ? [imageUrl] : undefined,
    },
    robots: { index: !noIndex, follow: !noIndex },
    alternates: url && !noIndex ? { canonical: url } : undefined,
    metadataBase: siteConfig.origin ? new URL(siteConfig.origin) : undefined,
  }
}
