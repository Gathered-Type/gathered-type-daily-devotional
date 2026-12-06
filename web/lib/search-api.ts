import { fetchPublished } from "@/lib/strapi"
import { mapStrapiPostToDevotional, type Devotional } from "@/lib/api"

interface SearchResult {
  unavailable: boolean
  devotionals: (Devotional & { searchText: string })[]
  pagination: {
    page: number
    pageSize: number
    pageCount: number
    total: number
  }
}

export async function searchDevotionals(query: string, page = 1, pageSize = 10): Promise<SearchResult> {
  const empty = { unavailable: false, devotionals: [], pagination: { page, pageSize, pageCount: 0, total: 0 } }
  if (query.length > 160) return empty

  try {
    const params = new URLSearchParams({ query, page: String(page), pageSize: String(pageSize) })
    const response = await fetchPublished(`/api/posts/content-search?${params}`)
    if (!response.ok) return { ...empty, unavailable: true }

    const result: {
      data: (Parameters<typeof mapStrapiPostToDevotional>[0] & { searchText?: string | null })[]
      meta: { pagination: SearchResult["pagination"] }
    } = await response.json()
    const devotionals = result.data.map(post => ({
      ...mapStrapiPostToDevotional(post),
      searchText: post.searchText ?? "",
    }))
    return { unavailable: false, devotionals, pagination: result.meta.pagination }
  } catch {
    return { ...empty, unavailable: true }
  }
}
