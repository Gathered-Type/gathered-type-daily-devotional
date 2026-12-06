import { createHmac, timingSafeEqual } from "node:crypto"

const MAX_BODY_BYTES = 4096
const MAX_CLOCK_SKEW_SECONDS = 300
const revisions = new Map<string, { expires: number; done: Promise<void> }>()

function reply(status: number, body: object): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } })
}

export async function handleRevalidation(
  request: Request,
  options: { secret?: string; invalidate: () => void | Promise<void>; nowSeconds?: number },
): Promise<Response> {
  if (!options.secret || Buffer.byteLength(options.secret) < 32) {
    return reply(503, { error: "Revalidation is not configured" })
  }

  const timestamp = request.headers.get("x-devotional-timestamp") || ""
  const signature = request.headers.get("x-devotional-signature") || ""
  const now = options.nowSeconds ?? Math.floor(Date.now() / 1000)
  if (!/^\d{1,12}$/.test(timestamp) || Math.abs(now - Number(timestamp)) > MAX_CLOCK_SKEW_SECONDS || !/^sha256=[a-f0-9]{64}$/.test(signature)) {
    return reply(401, { error: "Invalid signature" })
  }

  const reader = request.body?.getReader()
  if (!reader) return reply(400, { error: "Missing body" })
  const chunks: Uint8Array[] = []
  let size = 0
  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > MAX_BODY_BYTES) {
        await reader.cancel()
        return reply(413, { error: "Body too large" })
      }
      chunks.push(value)
    }
  } catch {
    return reply(400, { error: "Invalid body" })
  }
  const body = Buffer.concat(chunks)
  const expected = createHmac("sha256", options.secret).update(timestamp + ".").update(body).digest()
  if (!timingSafeEqual(expected, Buffer.from(signature.slice(7), "hex"))) {
    return reply(401, { error: "Invalid signature" })
  }

  let revision: string
  try {
    const payload = JSON.parse(body.toString("utf8"))
    if (payload?.event !== "devotional.content.changed") return reply(400, { error: "Unsupported event" })
    if (typeof payload.revision !== "string" || !/^[a-z0-9-]{1,64}$/i.test(payload.revision)) {
      return reply(400, { error: "Invalid revision" })
    }
    revision = payload.revision
  } catch {
    return reply(400, { error: "Invalid JSON" })
  }

  for (const [key, entry] of revisions) {
    if (entry.expires < now) revisions.delete(key)
  }
  const previous = revisions.get(revision)
  const done = previous?.done ?? Promise.resolve().then(options.invalidate)
  if (!previous) revisions.set(revision, { expires: now + 2 * MAX_CLOCK_SKEW_SECONDS, done })

  try {
    await done
    return reply(200, { revalidated: true, ...(previous ? { duplicate: true } : {}) })
  } catch {
    if (revisions.get(revision)?.done === done) revisions.delete(revision)
    // The sender retains its durable pending notification and retries later.
    console.error("[content-cache] Invalidation failed")
    return reply(503, { error: "Revalidation failed" })
  }
}
