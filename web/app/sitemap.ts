import type { MetadataRoute } from "next"
import { connection } from "next/server"
import { fetchDevotionalList } from "@/lib/api"
import { fetchPaginatedResources } from "@/lib/resource-api"
import { dateToUrlPath } from "@/lib/date-utils"
import { siteConfig } from "@/lib/site-config"

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection()
  const origin = siteConfig.origin
  if (!origin) return []

  const [devotionals, { resources }] = await Promise.all([
    fetchDevotionalList(100),
    fetchPaginatedResources(1, 100),
  ])

  return [
    ...["/", "/about", "/archive", "/resources"].map((path) => ({ url: new URL(path, origin).href })),
    ...devotionals.map((post) => ({
      url: new URL(`${dateToUrlPath(post.date)}/${encodeURIComponent(post.slug)}`, origin).href,
      lastModified: post.datePublished || undefined,
    })),
    ...resources.map((resource) => ({
      url: new URL(`/resources/${encodeURIComponent(resource.slug)}`, origin).href,
      lastModified: resource.publishedAt || undefined,
    })),
  ]
}
