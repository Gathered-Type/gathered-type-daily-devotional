import { formatNumber } from "@/lib/date-utils"
import { constructMetadata } from "@/lib/metadata"
import { countMessage, message } from "@/lib/i18n"
import Link from "next/link"
import { Card, CardContent, CardHeader } from "@/components/ui/card"

// Enable ISR - revalidate every 6 hours (resources rarely change)
export const revalidate = 21600
export const metadata = constructMetadata({ title: message("resources"), path: "/resources" })
import { fetchPaginatedResources } from "@/lib/resource-api"
import { Pagination } from "@/components/pagination"
import { ErrorFallbackImage } from "@/components/error-fallback-image"
import { Badge } from "@/components/ui/badge"
import { ResourceSearchBar } from "@/components/resource-search-bar"
import { searchResources } from "@/lib/resource-search-api"

interface ResourcesPageProps {
  searchParams: Promise<{
    page?: string
    q?: string
  }>
}

export default async function ResourcesPage({ searchParams: searchParamsPromise }: ResourcesPageProps) {
  const searchParams = await searchParamsPromise
  // Get the current page from the URL query parameters
  const currentPage = Math.max(1, Number.parseInt(searchParams.page ?? "", 10) || 1)
  const pageSize = 12 // Number of resources per page
  const searchQuery = typeof searchParams.q === "string" ? searchParams.q.trim() : ""

  // Fetch resources based on whether there's a search query or not
  const { resources, pagination, unavailable } = searchQuery
    ? await searchResources(searchQuery, currentPage, pageSize)
    : { ...await fetchPaginatedResources(currentPage, pageSize), unavailable: false }

  return (
    <main className="container mx-auto px-4 py-8 md:py-12 max-w-full lg:max-w-6xl">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
        <div>
          <h1 className="text-3xl md:text-4xl font-bold font-heading mb-2">{message("resources")}</h1>
          <p className="text-lg text-muted-foreground font-content">{message("resourceDescription")}</p>
        </div>
        <div className="w-full sm:w-auto sm:min-w-[250px]">
          <ResourceSearchBar placeholder={message("searchResourcesPlaceholder")} compact={true} />
        </div>
      </div>

      {searchQuery && (
        <div className="bg-muted/30 rounded-lg p-4 mb-8">
          {unavailable
            ? <p className="font-content" role="status">{message("searchUnavailable")}</p>
            : <p className="font-content">{countMessage("resultsFor", pagination.total, formatNumber(pagination.total), searchQuery)}</p>}
          <Link href="/resources" className="text-sm text-primary hover:underline font-content mt-2 inline-block">
            ← {message("allResources")}
          </Link>
        </div>
      )}

      {pagination.total > 0 && (
        <p className="mb-4 text-sm text-muted-foreground">
          {countMessage("resourcesPagination", pagination.total, formatNumber(pagination.page), formatNumber(pagination.pageCount), formatNumber(pagination.total))}
        </p>
      )}

      {unavailable ? null : resources.length > 0 ? (
        <div className="grid gap-8 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
          {resources.map((resource) => (
            <Link
              key={resource.id}
              href={`/resources/${encodeURIComponent(resource.slug)}`}
              className="block h-full transition-transform hover:scale-[1.02] duration-300"
            >
              <Card className="h-full flex flex-col overflow-hidden border dark:border-border hover:shadow-lg transition-all duration-300 group cursor-pointer">
                <div className="relative aspect-[4/3] w-full overflow-hidden">
                  {resource.featuredImage ? (
                    <ErrorFallbackImage
                      src={resource.featuredImage}
                      fallbackSrc="/resource-art.svg"
                      alt={resource.title}
                      fill
                      className="object-cover transition-transform duration-300 group-hover:scale-105"
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    />
                  ) : (
                    <ErrorFallbackImage
                      src="/resource-art.svg"
                      fallbackSrc="/resource-art.svg"
                      alt=""
                      fill
                      className="object-cover transition-transform duration-300 group-hover:scale-105"
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
                  {resource.categories.length > 0 && (
                    <div className="absolute top-3 right-3 z-10">
                      <Badge variant="secondary" className="font-content text-sm shadow-md">
                        {resource.categories[0]}
                      </Badge>
                    </div>
                  )}
                </div>

                <CardHeader className="py-4 flex-grow">
                  <h2 className="text-xl md:text-2xl font-bold line-clamp-2 font-heading group-hover:text-primary transition-colors">
                    {resource.title}
                  </h2>
                  {resource.authors.length > 0 && (
                    <p className="text-base text-muted-foreground font-content mt-1">
                      <span className="text-lg mr-2">{message("by")}</span>
                      {resource.authors.join(", ")}
                    </p>
                  )}
                </CardHeader>

                <CardContent className="py-0 pb-5 flex-grow">
                  <div
                    className="text-sm max-w-none font-content line-clamp-3 text-muted-foreground mt-2 leading-relaxed"
                    dangerouslySetInnerHTML={{ __html: resource.description }}
                  />
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      ) : (
        <div className="text-center py-16 bg-muted/30 rounded-lg">
          {searchQuery ? (
            <p className="text-xl text-muted-foreground font-content">{message("noResourceResults", searchQuery)}</p>
          ) : (
            <p className="text-xl text-muted-foreground font-content">{message("noResources")}</p>
          )}
        </div>
      )}

      {/* Pagination component */}
      <Pagination
        currentPage={pagination.page}
        totalPages={pagination.pageCount}
        baseUrl={searchQuery ? `/resources?q=${encodeURIComponent(searchQuery)}` : "/resources"}
      />
    </main>
  )
}
