import "server-only"
import { imageOrigins } from "./image-origins.mjs"

const baseUrl = process.env.STRAPI_API_URL?.trim().replace(/\/+$/, "")
const mediaBase = process.env.STRAPI_MEDIA_URL?.trim().replace(/\/+$/, "") || baseUrl
const audioBucket = URL.parse(process.env.STRAPI_AUDIO_BUCKET_URL?.trim() || "")
const cmsMediaOrigins = new Set([baseUrl, mediaBase].map(value => value && URL.parse(value)?.origin))
const allowedImages = new Set(imageOrigins)
const readToken = process.env.STRAPI_API_KEY?.trim()

export async function fetchPublished(path: string, next?: NonNullable<RequestInit["next"]>) {
  if (!baseUrl) {
    return Response.json({ data: [], meta: { pagination: { page: 1, pageSize: 0, pageCount: 0, total: 0 } } })
  }
  return fetch(`${baseUrl}${path}`, {
    headers: readToken ? { Authorization: `Bearer ${readToken}` } : undefined,
    ...(next ? { next } : { cache: "no-store" }),
    redirect: "error",
    signal: AbortSignal.timeout(5000),
  })
}

export function mediaUrl(path: string | null | undefined) {
  if (!path) return undefined
  const url = URL.parse(path, mediaBase ? `${mediaBase}/` : undefined)
  if (url && ["https:", "http:"].includes(url.protocol) && !url.username && !url.password) return url.href
}

export function imageUrl(path: string | null | undefined) {
  const url = mediaUrl(path)
  return url && allowedImages.has(new URL(url).origin) ? url : undefined
}

export function audioMediaUrl(path: unknown) {
  if (typeof path !== "string") return
  const resolved = mediaUrl(path)
  if (!resolved) return

  const url = new URL(resolved)
  if (url.search || url.hash) return
  // Reject encoded separators and traversal before passing a path to another HTTP server.
  for (const segment of url.pathname.split("/")) {
    let decoded: string
    try { decoded = decodeURIComponent(segment) } catch { return }
    if (decoded === "." || decoded === ".." || /[/\\%\p{Cc}]/u.test(decoded)) return
  }

  if (cmsMediaOrigins.has(url.origin) && /^\/uploads\/[^/]+$/.test(url.pathname)) return resolved

  if (audioBucket?.protocol !== "https:" || audioBucket.username || audioBucket.password ||
      audioBucket.search || audioBucket.hash || audioBucket.origin !== url.origin) return
  const prefix = audioBucket.pathname.replace(/\/+$/, "") + "/"
  if (url.pathname.startsWith(prefix) && url.pathname.length > prefix.length && !url.pathname.endsWith("/")) return resolved
}

const counterToken = process.env.STRAPI_WRITE_API_KEY?.trim()
const counterCollections = {
  views: "posts",
  "audio-plays": "posts",
  downloads: "resources",
} as const

export const countersEnabled = Boolean(baseUrl && counterToken && process.env.READER_COUNTERS_ENABLED !== "false")

export function validCounter(kind: string, documentId: string): kind is keyof typeof counterCollections {
  return Object.hasOwn(counterCollections, kind) && /^[a-z0-9-]{1,64}$/i.test(documentId)
}

export async function incrementCounter(kind: keyof typeof counterCollections, documentId: string) {

  const collection = counterCollections[kind]
  try {
    const response = await fetch(`${baseUrl}/api/${collection}/${documentId}/counters/${kind}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${counterToken}` },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(5000),
    })
    if (response.status === 204 || response.status === 404) return response.status
    return 502
  } catch {
    return 502
  }
}
