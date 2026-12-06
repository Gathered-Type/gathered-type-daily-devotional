import { decodeRouteSegment } from "@/lib/utils"
import { publicationDay, publicationDayBounds } from "@/lib/publication-date"
import { CONTENT_CACHE_TAG, ARTICLE_CACHE_SECONDS, LATEST_CACHE_SECONDS } from "@/lib/content-cache"
import { parseISO } from "date-fns"
import { fetchPublished, imageUrl, mediaUrl } from "@/lib/strapi"
import { cache } from "react"
import { legacyParagraph, sanitizeRichText } from "@/lib/rich-text"

const API_CACHE_TIME = ARTICLE_CACHE_SECONDS

// Types for our Strapi content
export interface Devotional {
  id: number
  documentId: string
  title: string
  content: string
  reference: string
  verse: string
  yearlyReading: string
  date: string
  slug: string
  featuredImage?: string
  audioFile?: string
  author?: string
  tags: string[]
  categories: string[]
  datePublished: string
}

// Strapi API response types
interface StrapiMedia {
  url: string
  formats?: {
    large?: { url: string }
    medium?: { url: string }
    small?: { url: string }
    thumbnail?: { url: string }
  }
}

interface StrapiParagraph {
  type: string
  children: { text: string; type: string }[]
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
}

interface StrapiAudio {
  url: string
}

interface StrapiPost {
  id: number
  documentId: string
  Title: string
  Slug: string
  Devotional: string | StrapiParagraph[]
  BiblePassage?: string | null
  BibleVerse: string | null
  YearlyBibleReading: string | null
  createdAt: string
  publishedAt: string
  DatePublished: string
  MP3Audio: StrapiAudio | null
  FeaturedImage: StrapiMedia | null
  tags: StrapiTag[]
  categories: StrapiCategory[]
  authors: StrapiAuthor[]
}

interface StrapiResponse {
  data: StrapiPost[]
  meta: {
    pagination: {
      page: number
      pageSize: number
      pageCount: number
      total: number
    }
  }
}

// Helper function to convert Strapi post to our Devotional format
export function mapStrapiPostToDevotional(post: StrapiPost): Devotional {
  // Convert the Devotional array of paragraphs to HTML
  let contentHtml = ""
  let reference = ""
  let verse = ""

  if (Array.isArray(post.Devotional)) {
    contentHtml = post.Devotional.map((paragraph) => {
      const text = paragraph.children?.map((child) => child.text ?? "").join("") ?? ""
      return legacyParagraph(text)
    }).join("")

    reference = post.Devotional[0]?.children?.[0]?.text || ""
    verse = post.Devotional[1]?.children?.[0]?.text || ""
  } else if (post.Devotional) {
    contentHtml = post.Devotional
  }

  const featuredImage = post.FeaturedImage?.url || post.FeaturedImage?.formats?.large?.url || null
  const audioFile = post.MP3Audio?.url || null
  const author = post.authors?.[0]?.Name
  const tags = Array.isArray(post.tags) ? post.tags.map((tag) => tag.Name) : []
  const categories = Array.isArray(post.categories) ? post.categories.map((category) => category.Name) : []

  // Handle timezone conversion for dates
  const dateStr = post.DatePublished || post.publishedAt
  const formattedDate = publicationDay(dateStr || new Date())

  return {
    id: post.id,
    documentId: post.documentId,
    title: post.Title,
    content: sanitizeRichText(contentHtml, imageUrl),
    reference: post.BiblePassage || reference,
    verse: post.BibleVerse || verse || "",
    yearlyReading: post.YearlyBibleReading || "",
    date: formattedDate,
    slug: post.Slug,
    featuredImage: imageUrl(featuredImage),
    audioFile: mediaUrl(audioFile),
    author,
    tags,
    categories,
    datePublished: dateStr || "", // Keep original UTC for internal use
  }
}

// The string key deduplicates the page and metadata reads.
export const fetchDevotionalsByDate = cache(async (day: string, limit = 10): Promise<Devotional[]> => {
  try {
    const { startUTC, nextUTC } = publicationDayBounds(day)
    const apiUrl = `/api/posts?status=published&filters[DatePublished][$gte]=${startUTC}&filters[DatePublished][$lt]=${nextUTC}&pagination[pageSize]=${limit}&sort=DatePublished:asc&populate=*`

    const response = await fetchPublished(apiUrl, { revalidate: API_CACHE_TIME, tags: [CONTENT_CACHE_TAG] })

    if (!response.ok) {
      throw new Error(`Failed to fetch devotionals: ${response.status}`)
    }

    const data: StrapiResponse = await response.json()

    return data.data.map((post) => mapStrapiPostToDevotional(post))
  } catch (error) {
    return []
  }
})

// Update the fetchDevotionalBySlug function
// Wrapped in cache() to dedupe calls between generateMetadata and page component
export const fetchDevotionalBySlug = cache(async (slug: string): Promise<Devotional | null> => {
  try {
    const apiUrl = `/api/posts?status=published&filters[Slug][$eq]=${encodeURIComponent(decodeRouteSegment(slug))}&populate=*`

    const response = await fetchPublished(apiUrl, {
        revalidate: API_CACHE_TIME,
        tags: [CONTENT_CACHE_TAG, `devotional-${slug}`],
      })

    if (!response.ok) {
      if (response.status === 429) {
        return null
      }
      throw new Error(`Failed to fetch devotional by slug: ${response.status}`)
    }

    const data: StrapiResponse = await response.json()

    if (data.data.length > 0) {
      return mapStrapiPostToDevotional(data.data[0])
    }

    return null
  } catch (error) {
    return null
  }
})

// Update the fetchDevotionalList function
export async function fetchDevotionalList(limit: number, throughDay?: string): Promise<Devotional[]> {
  try {
    const cacheTag = `devotional-list-${limit}`

    const until = throughDay ? `&filters[DatePublished][$lt]=${publicationDayBounds(throughDay).nextUTC}` : ""
    const apiUrl = `/api/posts?status=published&pagination[page]=1&pagination[pageSize]=${limit}&sort=DatePublished:desc&populate=*${until}`

    const response = await fetchPublished(apiUrl, {
        revalidate: LATEST_CACHE_SECONDS,
        tags: [CONTENT_CACHE_TAG, cacheTag],
      })

    if (!response.ok) {
      throw new Error(`Failed to fetch devotional list: ${response.status}`)
    }

    const data: StrapiResponse = await response.json()

    return data.data.map((post) => mapStrapiPostToDevotional(post))
  } catch (error) {
    return []
  }
}

// Function to fetch devotionals by tag
// Wrapped in cache() to dedupe calls
export const fetchDevotionalsByTag = cache(async (tag: string): Promise<Devotional[]> => {
  try {
    const encodedTag = encodeURIComponent(tag.trim())
    const apiUrl = `/api/posts?status=published&` +
      `filters[tags][Name][$eq]=${encodedTag}` +
      `&fields[0]=Title&fields[1]=Slug&fields[2]=DatePublished&fields[3]=BibleVerse` +
      `&populate[FeaturedImage][fields][0]=url&populate[FeaturedImage][fields][1]=formats` +
      `&populate[authors][fields][0]=Name` +
      `&pagination[pageSize]=50` +
      `&sort=DatePublished:desc`

    const response = await fetchPublished(apiUrl, { revalidate: API_CACHE_TIME, tags: [CONTENT_CACHE_TAG] })

    if (!response.ok) {
      throw new Error(`Failed to fetch devotionals by tag: ${response.status}`)
    }

    const data: StrapiResponse = await response.json()

    return data.data.map((post) => mapStrapiPostToDevotional(post))
  } catch (error) {
    return []
  }
})

// Function to fetch devotionals by category
// Wrapped in cache() to dedupe calls
export const fetchDevotionalsByCategory = cache(async (category: string): Promise<Devotional[]> => {
  try {
    const encodedCategory = encodeURIComponent(category.trim())
    const apiUrl = `/api/posts?status=published&` +
      `filters[categories][Name][$eq]=${encodedCategory}` +
      `&fields[0]=Title&fields[1]=Slug&fields[2]=DatePublished&fields[3]=BibleVerse` +
      `&populate[FeaturedImage][fields][0]=url&populate[FeaturedImage][fields][1]=formats` +
      `&populate[authors][fields][0]=Name` +
      `&pagination[pageSize]=50` +
      `&sort=DatePublished:desc`

    const response = await fetchPublished(apiUrl, { revalidate: API_CACHE_TIME, tags: [CONTENT_CACHE_TAG] })

    if (!response.ok) {
      throw new Error(`Failed to fetch devotionals by category: ${response.status}`)
    }

    const data: StrapiResponse = await response.json()

    return data.data.map((post) => mapStrapiPostToDevotional(post))
  } catch (error) {
    console.error("Error fetching devotionals by category:", error)
    return []
  }
})

// Function to fetch paginated devotionals for the archive
// Wrapped in cache() to dedupe calls
export const fetchPaginatedDevotionals = cache(async (
  page = 1,
  pageSize = 10,
): Promise<{
  devotionals: Devotional[]
  pagination: {
    page: number
    pageSize: number
    pageCount: number
    total: number
  }
}> => {
  try {
    // Clamp page to reasonable bounds to prevent cache explosion from bots
    const safePage = Math.max(1, Math.min(page, 1000))
    
    const apiUrl = `/api/posts?status=published&pagination[page]=${safePage}&pagination[pageSize]=${pageSize}&sort=DatePublished:desc&populate=*`

    const response = await fetchPublished(apiUrl, { revalidate: API_CACHE_TIME, tags: [CONTENT_CACHE_TAG] })

    if (!response.ok) {
      throw new Error(`Failed to fetch paginated devotionals: ${response.status}`)
    }

    const data: StrapiResponse = await response.json()

    // Normalize author data - remove "Anonymous" at data layer
    const devotionals = data.data.map((post) => {
      const devotional = mapStrapiPostToDevotional(post)
      if (devotional.author === "Anonymous") {
        devotional.author = ""
      }
      return devotional
    })

    return {
      devotionals,
      pagination: data.meta.pagination,
    }
  } catch (error) {
    return {
      devotionals: [],
      pagination: {
        page: 1,
        pageSize: pageSize,
        pageCount: 1,
        total: 0,
      },
    }
  }
})

// Update the groupDevotionalsByTimeOfDay function to use datePublished
export function groupDevotionalsByTimeOfDay(devotionals: Devotional[]): {
  morning: Devotional[]
  evening: Devotional[]
} {
  if (devotionals.length <= 1) {
    return {
      morning: devotionals,
      evening: [],
    }
  }

  const sortedDevotionals = [...devotionals].sort((a, b) => {
    return new Date(a.datePublished).getTime() - new Date(b.datePublished).getTime()
  })

  return {
    morning: [sortedDevotionals[0]],
    evening: sortedDevotionals.slice(1),
  }
}

// Function to get devotional time of day
export function getDevotionalTimeOfDay(
  devotional: Devotional,
  allDevotionalsForDay?: Devotional[],
): "morning" | "evening" {
  if (!allDevotionalsForDay || allDevotionalsForDay.length <= 1) {
    return "morning"
  }

  const sortedDevotionals = [...allDevotionalsForDay].sort((a, b) => {
    return new Date(a.datePublished).getTime() - new Date(b.datePublished).getTime()
  })

  const isOldestPost = sortedDevotionals[0].id === devotional.id
  return isOldestPost ? "morning" : "evening"
}

// Function to fetch the previous devotional
// Wrapped in cache() to dedupe calls
export const fetchPreviousDevotional = cache(async (date: string): Promise<Devotional[]> => {
  try {
    const apiUrl = `/api/posts?status=published&filters[DatePublished][$lt]=${publicationDayBounds(date).startUTC}&sort=DatePublished:desc&pagination[pageSize]=1&populate=*`

    const response = await fetchPublished(apiUrl, { revalidate: API_CACHE_TIME, tags: [CONTENT_CACHE_TAG] })

    if (!response.ok) {
      throw new Error(`Failed to fetch previous devotional: ${response.status}`)
    }

    const data: StrapiResponse = await response.json()

    if (data.data.length > 0) {
      return data.data.map((post) => mapStrapiPostToDevotional(post))
    }

    return []
  } catch (error) {
    return []
  }
})

// Function to fetch the next devotional
// Wrapped in cache() to dedupe calls
export const fetchNextDevotional = cache(async (date: string): Promise<Devotional[]> => {
  try {
    const apiUrl = `/api/posts?status=published&filters[DatePublished][$gte]=${publicationDayBounds(date).nextUTC}&sort=DatePublished:asc&pagination[pageSize]=1&populate=*`

    const response = await fetchPublished(apiUrl, { revalidate: API_CACHE_TIME, tags: [CONTENT_CACHE_TAG] })

    if (!response.ok) {
      throw new Error(`Failed to fetch next devotional: ${response.status}`)
    }

    const data: StrapiResponse = await response.json()

    if (data.data.length > 0) {
      return data.data.map((post) => mapStrapiPostToDevotional(post))
    }

    return []
  } catch (error) {
    return []
  }
})

export const fetchLatestPostDate = cache(async (): Promise<Date | null> => {
  try {
    const apiUrl = `/api/posts?status=published&pagination[page]=1&pagination[pageSize]=1&sort=DatePublished:desc&populate=*`

    const response = await fetchPublished(apiUrl, {
        revalidate: LATEST_CACHE_SECONDS,
        tags: [CONTENT_CACHE_TAG, "latest-post-date"],
      })

    if (!response.ok) {
      throw new Error(`Failed to fetch latest post date: ${response.status}`)
    }

    const data: StrapiResponse = await response.json()

    if (data.data.length > 0) {
      const latestPost = data.data[0]
      return parseISO(publicationDay(latestPost.DatePublished || latestPost.publishedAt))
    }

    return null
  } catch (error) {
    return null
  }
})
