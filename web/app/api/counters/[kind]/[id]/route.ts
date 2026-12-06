import { countersEnabled, incrementCounter, validCounter } from "@/lib/strapi"
import { siteConfig } from "@/lib/site-config"
import { createRateLimit, tooManyRequests, visitorKey } from "@/lib/public-request-limits"

const DEDUPLICATION_MS = 60_000
const MAX_ACTIVE_WRITES = 4
let activeWrites = 0
const limitCounters = createRateLimit(30, 180)
const recentActions = new Map<string, number>()

export async function POST(request: Request, { params }: { params: Promise<{ kind: string; id: string }> }) {
  const origin = request.headers.get("origin")
  const readerOrigin = siteConfig.origin || new URL(request.url).origin
  if (request.headers.get("sec-fetch-site") !== "same-origin" || (origin && origin !== readerOrigin)) {
    return new Response(null, { status: 403 })
  }

  const { kind, id } = await params
  if (!validCounter(kind, id)) return new Response(null, { status: 404 })
  if (!countersEnabled) return new Response(null, { status: 204 })

  const now = Date.now()
  const visitor = visitorKey(request)
  const retry = limitCounters(visitor, now)
  if (retry) return tooManyRequests(retry)

  // By insertion order, any later expiry is also in the future.
  for (const [key, expires] of recentActions) {
    if (expires > now) break
    recentActions.delete(key)
  }
  const key = `${visitor}/${kind}/${id}`
  const expires = recentActions.get(key)
  if (expires) return tooManyRequests(Math.ceil((expires - now) / 1000))
  if (activeWrites >= MAX_ACTIVE_WRITES) return tooManyRequests(1)
  recentActions.set(key, now + DEDUPLICATION_MS)

  activeWrites++
  try {
    const status = await incrementCounter(kind, id)
    // A definitive miss is safe to retry. Preserve deduplication when the CMS
    // might have committed a write before the request failed or timed out.
    if (status === 404) recentActions.delete(key)
    return new Response(null, { status })
  } finally {
    activeWrites--
  }
}
