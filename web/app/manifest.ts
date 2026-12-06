import type { MetadataRoute } from "next"
import { siteConfig } from "@/lib/site-config"
import { siteLocale } from "@/lib/i18n/locale"

export default function manifest(): MetadataRoute.Manifest {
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
