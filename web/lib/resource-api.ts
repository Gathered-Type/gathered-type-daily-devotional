import { decodeRouteSegment } from "@/lib/utils"
import { fetchPublished, imageUrl } from "@/lib/strapi"
import { sanitizeRichText } from "@/lib/rich-text"
import { CONTENT_CACHE_TAG } from "@/lib/content-cache"
// Types for our Strapi content
export interface Resource {
  id: number
  documentId: string
  title: string
  slug: string
  description: string
  featuredImage?: string
  secondaryImage?: string
  ebookPDFs: {
    id: number
    url: string
    name: string
    size: number
    mime: string
  }[]
  categories: string[]
  tags: string[]
  authors: string[]
  publishedAt: string
}

// Strapi API response types
interface StrapiMedia {
  id: number
  url: string
  name: string
  size: number
  mime: string
  formats?: {
    large?: { url: string }
    medium?: { url: string }
    small?: { url: string }
    thumbnail?: { url: string }
  }
}

interface StrapiTag {
  id: number
  Name: string
  slug: string
}

interface StrapiCategory {
  id: number
  Name: string
  slug: string
}

interface StrapiAuthor {
  id: number
  Name: string
  Photo?: StrapiMedia
}

interface StrapiResource {
  id: number
  documentId: string
  Title: string
  Slug: string
  Description: string
  FeaturedImage: StrapiMedia | null
  SecondaryImage: StrapiMedia | null
  EbookPDF: StrapiMedia[] | null
  publishedAt: string
  tags: StrapiTag[]
  categories: StrapiCategory[]
  authors: StrapiAuthor[]
}

interface StrapiResponse {
  data: {
    id: number
    attributes: StrapiResource
  }[]
  meta: {
    pagination: {
      page: number
      pageSize: number
      pageCount: number
      total: number
    }
  }
}

// Helper function to convert Strapi resource to our Resource format
export function mapStrapiResourceToResource(strapiResource: any): Resource {
  const resource = strapiResource.attributes || strapiResource

  // Get the featured image URL
  const featuredImage =
    resource.FeaturedImage?.url ||
    (resource.FeaturedImage?.data?.attributes
      ? resource.FeaturedImage.data.attributes.url ||
        resource.FeaturedImage.data.attributes.formats?.large?.url ||
        resource.FeaturedImage.data.attributes.formats?.medium?.url ||
        resource.FeaturedImage.data.attributes.formats?.small?.url
      : null)

  // Get the secondary image URL
  const secondaryImage =
    resource.SecondaryImage?.url ||
    (resource.SecondaryImage?.data?.attributes
      ? resource.SecondaryImage.data.attributes.url ||
        resource.SecondaryImage.data.attributes.formats?.large?.url ||
        resource.SecondaryImage.data.attributes.formats?.medium?.url ||
        resource.SecondaryImage.data.attributes.formats?.small?.url
      : null)

  // Extract ebook PDFs
  const ebookPDFs = resource.EbookPDF?.data
    ? resource.EbookPDF.data.map((pdf: any) => ({
        id: pdf.id,
        url: pdf.attributes.url,
        name: pdf.attributes.name,
        size: pdf.attributes.size,
        mime: pdf.attributes.mime,
      }))
    : resource.EbookPDF || []

  // Extract tags, categories, and authors with safety checks
  const tags = (resource.tags?.data ?? resource.tags ?? []).map((tag: any) => (tag.attributes ?? tag).Name)

  const categories = (resource.categories?.data ?? resource.categories ?? []).map((category: any) => (category.attributes ?? category).Name)

  const authors = (resource.authors?.data ?? resource.authors ?? []).map((author: any) => (author.attributes ?? author).Name)

  return {
    id: strapiResource.id,
    documentId: resource.documentId,
    title: resource.Title,
    slug: resource.Slug,
    description: sanitizeRichText(resource.Description || "", imageUrl),
    featuredImage: imageUrl(featuredImage),
    secondaryImage: imageUrl(secondaryImage),
    ebookPDFs: ebookPDFs.flatMap((pdf: Resource["ebookPDFs"][number]) => {
      const url = imageUrl(pdf.url)
      return url ? [{ ...pdf, url }] : []
    }),
    categories,
    tags,
    authors,
    publishedAt: resource.publishedAt,
  }
}

// Function to fetch paginated resources
export async function fetchPaginatedResources(
  page = 1,
  pageSize = 10,
): Promise<{
  resources: Resource[]
  pagination: {
    page: number
    pageSize: number
    pageCount: number
    total: number
  }
}> {
  try {
    const apiUrl = `/api/resources?status=published&pagination[page]=${page}&pagination[pageSize]=${pageSize}&sort=publishedAt:desc&populate=*`

    const response = await fetchPublished(apiUrl, { revalidate: 3600, tags: [CONTENT_CACHE_TAG] })

    if (!response.ok) {
      throw new Error(`Failed to fetch paginated resources: ${response.status}`)
    }

    const data = await response.json()

    return {
      resources: data.data.map((item: any) => mapStrapiResourceToResource(item)),
      pagination: data.meta.pagination,
    }
  } catch (error) {
    // Silently handle errors in production
    return {
      resources: [],
      pagination: {
        page: 1,
        pageSize: pageSize,
        pageCount: 1,
        total: 0,
      },
    }
  }
}

// Function to fetch a resource by slug
export async function fetchResourceBySlug(slug: string): Promise<Resource | null> {
  try {
    const apiUrl = `/api/resources?status=published&filters[Slug][$eq]=${encodeURIComponent(decodeRouteSegment(slug))}&populate=*`

    const response = await fetchPublished(apiUrl, { revalidate: 3600, tags: [CONTENT_CACHE_TAG] })

    if (!response.ok) {
      throw new Error(`Failed to fetch resource by slug: ${response.status}`)
    }

    const data = await response.json()

    if (data.data.length > 0) {
      return mapStrapiResourceToResource(data.data[0])
    }

    return null
  } catch (error) {
    // Silently handle errors in production
    return null
  }
}
