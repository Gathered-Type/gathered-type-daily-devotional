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
      // Also drops CMS responses that a page cached without the content tag.
      revalidatePath("/", "layout")
    },
  })
}
