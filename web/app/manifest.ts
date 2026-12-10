import type { MetadataRoute } from "next"
import { connection } from "next/server"
import { siteConfig } from "@/lib/site-config"
import { siteLocale } from "@/lib/i18n/locale"

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  await connection()
  return {
    name: siteConfig.name,
    short_name: siteConfig.name,
    description: siteConfig.description,
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#9e412e",
    icons: [{ src: siteConfig.logo, sizes: "any" }],
    lang: siteLocale.tag,
    dir: siteLocale.direction,
  }
}
