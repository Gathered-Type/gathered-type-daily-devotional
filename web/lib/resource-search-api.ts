import { fetchPublished } from "@/lib/strapi"
import { mapStrapiResourceToResource, type Resource } from "@/lib/resource-api"

interface SearchResult {
  unavailable: boolean
  resources: Resource[]
  pagination: {
    page: number
    pageSize: number
    pageCount: number
    total: number
  }
}

export async function searchResources(query: string, page = 1, pageSize = 10): Promise<SearchResult> {
  const empty = { unavailable: false, resources: [], pagination: { page, pageSize, pageCount: 0, total: 0 } }
  if (query.length > 160) return empty

  try {
    const params = new URLSearchParams({ query, page: String(page), pageSize: String(pageSize) })
    const response = await fetchPublished(`/api/resources/content-search?${params}`)
    if (!response.ok) return { ...empty, unavailable: true }

    const result = await response.json()
    return { unavailable: false, resources: result.data.map(mapStrapiResourceToResource), pagination: result.meta.pagination }
  } catch {
    return { ...empty, unavailable: true }
  }
}
