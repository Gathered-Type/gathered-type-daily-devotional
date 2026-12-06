import { fetchResourceBySlug } from "@/lib/resource-api"
import { imageUrl } from "@/lib/strapi"

export async function GET(request: Request, { params }: { params: Promise<{ slug: string; fileId: string }> }) {
  const { slug, fileId } = await params
  const resource = await fetchResourceBySlug(slug)
  const file = resource?.ebookPDFs.find(pdf => String(pdf.id) === fileId)
  const url = imageUrl(file?.url)
  if (!file || !url) return new Response(null, { status: 404 })

  try {
    const response = await fetch(url, { cache: "no-store", redirect: "error", signal: request.signal })
    if (!response.ok || !response.body) {
      await response.body?.cancel()
      return new Response(null, { status: 502 })
    }
    const name = encodeURIComponent(file.name).replace(/[!'()*]/g, char => "%" + char.charCodeAt(0).toString(16))
    return new Response(response.body, {
      headers: {
        "Content-Type": "application/octet-stream",
        "Content-Disposition": `attachment; filename*=UTF-8''${name}`,
        "X-Content-Type-Options": "nosniff",
      },
    })
  } catch {
    return new Response(null, { status: 502 })
  }
}
