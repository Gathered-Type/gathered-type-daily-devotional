import { format } from "date-fns"
import { DatePicker } from "@/components/date-picker"
import { dateToUrlPath, formatCalendarDate, formatNumber } from "@/lib/date-utils"
import { countMessage, message } from "@/lib/i18n"
import Link from "next/link"
import { constructMetadata } from "@/lib/metadata"
import { ErrorFallbackImage } from "@/components/error-fallback-image"

// Enable ISR - revalidate every 6 hours (content rarely changes)
export const revalidate = 21600
export const metadata = constructMetadata({ title: message("archive"), path: "/archive" })

import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { fetchLatestPostDate, fetchPaginatedDevotionals } from "@/lib/api"
import { Pagination } from "@/components/pagination"

interface ArchivePageProps {
  searchParams: Promise<{ page?: string }>
}

export default async function ArchivePage({ searchParams: searchParamsPromise }: ArchivePageProps) {
  const searchParams = await searchParamsPromise
  // Get the current page from the URL query parameters with validation to prevent cache explosion
  const currentPageRaw = searchParams.page ? Number.parseInt(searchParams.page) : 1
  const currentPage = Number.isFinite(currentPageRaw) && currentPageRaw > 0 ? currentPageRaw : 1
  const pageSize = 12 // Number of devotionals per page

  // Fetch paginated devotionals
  const [{ devotionals, pagination }, latest] = await Promise.all([
    fetchPaginatedDevotionals(currentPage, pageSize),
    fetchLatestPostDate(),
  ])
  
  // Return 404 for out-of-range pages (after first page)
  if (currentPage > 1 && currentPage > pagination.pageCount) {
    const { notFound } = await import("next/navigation")
    notFound()
  }

  return (
    <main className="container mx-auto px-4 py-6 md:py-10 max-w-full lg:max-w-6xl">
      <div className="relative z-10 flex flex-wrap justify-between items-center mb-8 gap-4">
        <h1 className="text-2xl md:text-3xl font-bold font-heading">{message("archive")}</h1>
        {latest && <div className="w-full sm:w-56"><DatePicker selectedDay={format(latest, "yyyy-MM-dd")} /></div>}
        {pagination.total > 0 && (
          <p className="text-sm text-muted-foreground">
            {countMessage("archivePagination", pagination.total, formatNumber(pagination.page), formatNumber(pagination.pageCount), formatNumber(pagination.total))}
          </p>
        )}
      </div>

      {devotionals.length > 0 ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {devotionals.map((devotional) => (
            <Link key={devotional.id} href={`${dateToUrlPath(devotional.date)}/${encodeURIComponent(devotional.slug)}`} prefetch={false}>
              <Card className="h-full hover:bg-muted/50 transition-all duration-300 hover:shadow-md overflow-hidden flex flex-col border dark:border-border">
                <div className="relative aspect-[16/9] w-full">
                  {devotional.featuredImage ? (
                    <ErrorFallbackImage
                      src={devotional.featuredImage || "/devotional-art.svg"}
                      fallbackSrc="/devotional-art.svg"
                      alt={devotional.title}
                      fill
                      className="object-cover"
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    />
                  ) : (
                    <ErrorFallbackImage
                      src="/devotional-art.svg"
                      fallbackSrc="/devotional-art.svg"
                      alt=""
                      fill
                      className="object-cover"
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-background/80 to-transparent" />
                  <div className="absolute bottom-0 left-0 right-0 p-4">
                    <h2 className="text-lg font-semibold line-clamp-1 text-foreground drop-shadow-sm">
                      {devotional.title}
                    </h2>
                  </div>
                </div>
                <div className="flex-grow">
                  <CardHeader className="py-2 px-4">
                    <div className="flex flex-col space-y-1">
                      {devotional.author && (
                        <p className="text-xs font-content flex items-center">
                          <span className="font-normal mr-1 text-xs">{message("by")}</span>
                          <span className="text-xs font-normal">{devotional.author}</span>
                        </p>
                      )}
                      <p className="text-xs font-normal">
                        {formatCalendarDate(devotional.date)}
                      </p>
                    </div>
                  </CardHeader>
                  <CardContent className="py-0 pb-3 px-4">
                    <p className="text-xs text-muted-foreground line-clamp-2 font-content leading-relaxed">
                      {devotional.reference}
                    </p>
                  </CardContent>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      ) : (
        <div className="text-center py-12 bg-muted/30 rounded-lg">
          <p className="text-muted-foreground font-content">{message("noDevotionals")}</p>
        </div>
      )}

      {/* Pagination component */}
      <Pagination currentPage={pagination.page} totalPages={pagination.pageCount} baseUrl="/archive" />
    </main>
  )
}
