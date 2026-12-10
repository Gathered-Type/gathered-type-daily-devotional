// All published Strapi content shares a tag so publication also refreshes
// archives, searches, navigation, related posts, and the sitemap.
export const CONTENT_CACHE_TAG = "devotional-published-content"
export const ARTICLE_CACHE_SECONDS = 6 * 60 * 60
// Fallback if notification delivery is misconfigured or temporarily unavailable.
// A cached response is refreshed on a later request, not at a fixed time of day.
export const LATEST_CACHE_SECONDS = 15 * 60
