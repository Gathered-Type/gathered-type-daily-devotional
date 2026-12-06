import { dateToUrlPath, formatCalendarDate } from "@/lib/date-utils"
import { message } from "@/lib/i18n"
import { decodeRouteSegment } from "@/lib/utils"
import Link from "next/link"
import { constructMetadata } from "@/lib/metadata"
import { ErrorFallbackImage } from "@/components/error-fallback-image"
import { notFound } from "next/navigation"
import { Folder } from "lucide-react"

// Force static generation for better caching
export const dynamic = "force-static"
export const fetchCache = "force-cache"
export const revalidate = 21600

import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { fetchDevotionalsByCategory } from "@/lib/api"
import { CategoryBadge } from "@/components/category-badge"

// Note: generateStaticParams removed because Khmer category names create 
// URL-encoded paths that exceed filesystem filename length limits (ENAMETOOLONG).
// Pages will be generated on-demand via ISR instead.

interface CategoryPageProps {
  params: Promise<{
    category: string
  }>
}

export async function generateMetadata({ params }: CategoryPageProps) {
  const category = decodeRouteSegment((await params).category)
  return constructMetadata({
    title: message("taxonomyTitle", message("category"), category),
    description: message("categoryDescription", category),
    path: `/categories/${encodeURIComponent(category)}`,
  })
}

export default async function CategoryPage({ params: paramsPromise }: CategoryPageProps) {
  const params = await paramsPromise
  const category = decodeRouteSegment(params.category)
  const devotionals = await fetchDevotionalsByCategory(category)

  if (!devotionals.length) {
    return notFound()
  }

  return (
    <main className="container mx-auto px-4 py-6 md:py-10 max-w-full md:max-w-4xl">
      <div className="mb-8 border border-border p-6 rounded-lg">
        <div className="flex items-center gap-2 mb-2">
          <Folder className="h-6 w-6" />
          <h1 className="text-3xl md:text-4xl font-bold font-heading">{message("taxonomyTitle", message("category"), category)}</h1>
        </div>
        <p className="text-muted-foreground font-content">{message("categoryDescription", category)}</p>
        <div className="mt-4">
          <CategoryBadge category={category} size="lg" />
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-2">
        {devotionals.map((devotional) => (
          <Link key={devotional.id} href={`${dateToUrlPath(devotional.date)}/${encodeURIComponent(devotional.slug)}`} prefetch={false}>
            <Card className="h-full hover:bg-muted/50 transition-colors overflow-hidden flex flex-col border dark:border-border">
              <div className="relative aspect-[16/9] w-full">
                {devotional.featuredImage ? (
                  <ErrorFallbackImage
                    src={devotional.featuredImage || "/devotional-art.svg"}
                    fallbackSrc="/devotional-art.svg"
                    alt={devotional.title}
                    fill
                    className="object-cover"
                    sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 400px"
                  />
                ) : (
                  <ErrorFallbackImage
                    src="/devotional-art.svg"
                    fallbackSrc="/devotional-art.svg"
                    alt=""
                    fill
                    className="object-cover"
                    sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 400px"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-background/80 to-transparent" />
                <div className="absolute bottom-0 left-0 right-0 p-4">
                  <h2 className="text-xl font-semibold line-clamp-1 text-foreground drop-shadow-sm font-heading">
                    {devotional.title}
                  </h2>
                </div>
              </div>
              <div className="flex-grow">
                <CardHeader className="py-3 flex flex-row items-center">
                  <div>
                    <p className="text-sm font-medium font-content">
                      <span className="text-muted-foreground mr-2">{message("by")}</span>
                      {devotional.author || message("anonymous")}
                    </p>
                    <p className="text-xs text-muted-foreground font-content">
                      {formatCalendarDate(devotional.date)}
                    </p>
                  </div>
                </CardHeader>
                <CardContent className="py-0 pb-4">
                  <p className="text-sm text-muted-foreground line-clamp-2 font-content">{devotional.reference}</p>
                </CardContent>
              </div>
            </Card>
          </Link>
        ))}
      </div>

      <div className="mt-8 text-center">
        <Link href="/archive" className="text-primary hover:underline font-content">
          {message("backArchive")}
        </Link>
      </div>
    </main>
  )
}
