import { revalidatePath, revalidateTag } from "next/cache"
import { CONTENT_CACHE_TAG } from "@/lib/content-cache"
import { handleRevalidation } from "@/lib/revalidation"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function POST(request: Request): Promise<Response> {
  return handleRevalidation(request, {
    secret: process.env.REVALIDATE_SECRET,
    invalidate: () => {
      revalidateTag(CONTENT_CACHE_TAG)
      // Includes cached empty date pages/404s and sitemap route output. This
      // marks routes for regeneration; it does not rebuild every archive page.
      revalidatePath("/", "layout")
    },
  })
}
