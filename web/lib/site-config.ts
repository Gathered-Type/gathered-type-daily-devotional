import "server-only"
import { message } from "./i18n"

function optionalHttpUrl(value: string | undefined) {
  if (!value?.trim()) return undefined
  const url = new URL(value.trim())
  if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) {
    throw new Error("Expected an HTTP or HTTPS URL without credentials")
  }
  return url
}

// Next.js compiles `process.env.NEXT_PUBLIC_*` into a build. A lookup by name
// stays a start-up read, so one build serves any site.
const startupSetting = (name: string) => process.env[name]

const logo = process.env.SITE_LOGO?.trim()

export const siteConfig = {
  name: process.env.SITE_NAME?.trim() || message("siteName"),
  description: process.env.SITE_DESCRIPTION?.trim() || message("siteDescription"),
  origin: optionalHttpUrl(startupSetting("NEXT_PUBLIC_SERVER_URL"))?.origin,
  logo: logo && logo.startsWith("/") && !logo.startsWith("//")
    ? logo
    : optionalHttpUrl(logo)?.href ?? "/logo.svg",
  ogImage: "/social-image",
  socialLinks: [
    { name: "Facebook", url: optionalHttpUrl(process.env.SITE_FACEBOOK_URL)?.href },
    { name: "Instagram", url: optionalHttpUrl(process.env.SITE_INSTAGRAM_URL)?.href },
    { name: "YouTube", url: optionalHttpUrl(process.env.SITE_YOUTUBE_URL)?.href },
  ],
  gaId: startupSetting("NEXT_PUBLIC_GA_ID")?.trim(),
}

export function absoluteUrl(path: string): string | undefined {
  if (siteConfig.origin) return new URL(path, siteConfig.origin).href
  if (URL.canParse(path)) return new URL(path).href
}
