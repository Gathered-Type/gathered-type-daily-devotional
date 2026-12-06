import { createHmac, randomBytes } from "node:crypto"
import { isIP } from "node:net"

const MINUTE = 60_000
const salt = randomBytes(32)
const proxyHeader = process.env.READER_CLIENT_IP_HEADER?.trim()

export function visitorKey(request: Request) {
  // Trust one canonical address only when the operator has configured a proxy
  // to overwrite this header and blocked direct access to Next.js.
  const ip = proxyHeader ? request.headers.get(proxyHeader) : null
  if (!ip || !isIP(ip)) return "shared"
  return createHmac("sha256", salt).update(ip).digest("base64url")
}

export function createRateLimit(perVisitor: number, total: number) {
  const visitors = new Map<string, number>()
  let requests = 0
  let reset = 0

  return (visitor: string, now = Date.now()) => {
    if (now >= reset) {
      visitors.clear()
      requests = 0
      reset = now + MINUTE
    }
    const count = visitors.get(visitor) ?? 0
    if (requests >= total || count >= perVisitor) return Math.ceil((reset - now) / 1000)
    requests++
    visitors.set(visitor, count + 1)
    return 0
  }
}

export function tooManyRequests(retryAfter: number) {
  return new Response("Too many requests", {
    status: 429,
    headers: { "Retry-After": String(retryAfter), "Cache-Control": "no-store" },
  })
}
