import { audioMediaUrl, fetchPublished } from "@/lib/strapi"
import { decodeRouteSegment } from "@/lib/utils"

const noStore = { "Cache-Control": "private, no-store" }
const byteRanges = { "Accept-Ranges": "bytes" }

function normalizeRange(range: string, length: number) {
  const match = /^bytes=(?:(\d+)-(\d*)|-(\d+))$/i.exec(range)
  if (!match || length === 0) return
  const [, first, last, suffix] = match
  const start = suffix === undefined ? Number(first) : Math.max(0, length - Number(suffix))
  const end = last ? Math.min(Number(last), length - 1) : length - 1
  if (start <= end) return { start, end }
}

function contentLength(response: Response) {
  const value = response.headers.get("content-length")
  const length = value && /^\d+$/.test(value) ? Number(value) : NaN
  return Number.isSafeInteger(length) ? length : undefined
}

function audioType(response: Response) {
  const type = response.headers.get("content-type")
  const encoding = response.headers.get("content-encoding")
  return (!encoding || encoding === "identity") && type?.startsWith("audio/") ? type : undefined
}

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const notFound = () => new Response(null, { status: 404, headers: noStore })
  const badGateway = () => new Response(null, { status: 502, headers: noStore })

  try {
    const query = new URLSearchParams({
      status: "published",
      "filters[Slug][$eq]": decodeRouteSegment(slug),
      "fields[0]": "Slug",
      "populate[MP3Audio][fields][0]": "url",
      "pagination[pageSize]": "1",
    })
    const published = await fetchPublished(`/api/posts?${query}`)
    if (!published.ok) return badGateway()
    const { data } = await published.json()
    const url = audioMediaUrl(data[0]?.MP3Audio?.url)
    if (!url) return notFound()

    const options = {
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(30_000)]),
    } as const
    const headers = new Headers({
      ...noStore,
      ...byteRanges,
      "X-Content-Type-Options": "nosniff",
    })
    const mediaHeaders = new Headers({ "Accept-Encoding": "identity" })
    const requested = request.headers.get("range")
    let expectedRange: string | undefined
    let expectedLength: number | undefined
    // Serve the full file for multi-range requests.
    if (requested && !requested.includes(",")) {
      const metadata = await fetch(url, { ...options, method: "HEAD", headers: mediaHeaders })
      const length = contentLength(metadata)
      if (metadata.status !== 200 || length === undefined || !audioType(metadata)) return badGateway()

      const range = normalizeRange(requested, length)
      if (!range) {
        headers.set("Content-Range", `bytes */${length}`)
        headers.set("Content-Length", "0")
        return new Response(null, { status: 416, headers })
      }
      const { start, end } = range
      mediaHeaders.set("Range", `bytes=${start}-${end}`)
      expectedRange = `bytes ${start}-${end}/${length}`
      expectedLength = end - start + 1
    }

    const upstream = await fetch(url, { ...options, headers: mediaHeaders })
    const type = audioType(upstream)
    const length = contentLength(upstream)
    const status = expectedRange ? 206 : 200
    if (upstream.status !== status || !upstream.body || !type ||
        (expectedRange && (upstream.headers.get("content-range") !== expectedRange || length !== expectedLength))) {
      await upstream.body?.cancel()
      return badGateway()
    }

    headers.set("Content-Type", type)
    if (expectedRange) headers.set("Content-Range", expectedRange)
    if (length !== undefined) headers.set("Content-Length", String(length))
    return new Response(upstream.body, { status, headers })
  } catch {
    return badGateway()
  }
}
