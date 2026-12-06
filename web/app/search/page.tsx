import { dateToUrlPath, formatCalendarDate, formatNumber } from "@/lib/date-utils"
import { countMessage, message } from "@/lib/i18n"
import Link from "next/link"
import { constructMetadata } from "@/lib/metadata"
import { Search, Calendar, User } from "lucide-react"

// Enable ISR - revalidate every 5 minutes for search results
export const revalidate = 300
export const metadata = constructMetadata({ title: message("search"), path: "/search", noIndex: true })

import { Card, CardContent, CardHeader, CardFooter } from "@/components/ui/card"
import { Pagination } from "@/components/pagination"
import { SearchBar } from "@/components/search-bar"
import { ErrorFallbackImage } from "@/components/error-fallback-image"
import { searchDevotionals } from "@/lib/search-api"
import { HighlightedText } from "@/components/highlighted-text"
import { normalizeSearchTerm } from "@/lib/search-utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { LatestDevotionalsSuggestions } from "@/components/latest-devotionals-suggestions"
import { Suspense } from "react"

interface SearchPageProps {
  searchParams: Promise<{ q?: string; page?: string }>
}

export default async function SearchPage({ searchParams: searchParamsPromise }: SearchPageProps) {
  const searchParams = await searchParamsPromise
  const query = typeof searchParams.q === "string" ? searchParams.q.trim() : ""
  const currentPage = Math.max(1, Number.parseInt(searchParams.page ?? "", 10) || 1)
  const pageSize = 10

  // If no query, show the search form
  if (!query) {
    return (
      <main className="container mx-auto px-4 py-8 md:py-12 max-w-full lg:max-w-6xl">
        <div className="max-w-2xl mx-auto text-center">
          <h1 className="text-3xl md:text-4xl font-bold mb-6 font-heading">{message("search")}</h1>
          <div className="relative mb-8">
            <div className="absolute inset-0 bg-gradient-to-r from-primary/5 via-primary/10 to-primary/5 rounded-lg blur-xl"></div>
            <div className="relative bg-card rounded-lg p-6 shadow-sm border">
              <SearchBar className="max-w-xl mx-auto" placeholder={message("searchPlaceholder")} />
              <p className="mt-4 text-muted-foreground font-content">{message("searchByTitleOrContent")}</p>
            </div>
          </div>

        </div>
      </main>
    )
  }

  // Search for devotionals
  const { devotionals, pagination, unavailable } = await searchDevotionals(query, currentPage, pageSize)

  const highlight = normalizeSearchTerm(query)
  return (
    <main className="container mx-auto px-4 py-8 md:py-12 max-w-full lg:max-w-6xl">
      <div className="mb-8">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
          <h1 className="text-2xl md:text-3xl font-bold font-heading">{message("searchResults")}</h1>
          <div className="w-full md:w-auto md:min-w-[300px]">
            <SearchBar placeholder={message("searchPlaceholder")} className="search-results-page" />
          </div>
        </div>

        <div className="bg-muted/30 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {unavailable
            ? <p className="font-content" role="status">{message("searchUnavailable")}</p>
            : <p className="font-content">{countMessage("resultsFor", pagination.total, formatNumber(pagination.total), query)}</p>}

          {pagination.pageCount > 1 && (
            <p className="text-sm text-muted-foreground font-content">
              {message("pageOf", formatNumber(pagination.page), formatNumber(pagination.pageCount))}
            </p>
          )}
        </div>
      </div>

      {unavailable ? null : devotionals.length > 0 ? (
        <div className="space-y-6">
          {devotionals.map((devotional) => {
            const titleMatch = Boolean(highlight) && devotional.title.toLowerCase().includes(highlight.toLowerCase())
            const contentMatch = Boolean(highlight) && devotional.searchText.toLowerCase().includes(highlight.toLowerCase())

            return (
              <Link key={devotional.id} href={`${dateToUrlPath(devotional.date)}/${encodeURIComponent(devotional.slug)}`}>
                <Card className="overflow-hidden hover:bg-muted/50 transition-all duration-300 hover:shadow-md border dark:border-border group">
                  <div className="md:flex">
                    <div className="relative w-full md:w-48 h-48 md:h-auto overflow-hidden">
                      {devotional.featuredImage ? (
                        <ErrorFallbackImage
                          src={devotional.featuredImage}
                          fallbackSrc="/devotional-art.svg"
                          alt={devotional.title}
                          fill
                          className="object-cover transition-transform duration-500 group-hover:scale-105"
                          sizes="(max-width: 768px) 100vw, 192px"
                        />
                      ) : (
                        <ErrorFallbackImage
                          src="/devotional-art.svg"
                          fallbackSrc="/devotional-art.svg"
                          alt=""
                          fill
                          className="object-cover transition-transform duration-500 group-hover:scale-105"
                          sizes="(max-width: 768px) 100vw, 192px"
                        />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-r from-background/60 to-transparent md:hidden" />
                    </div>
                    <div className="flex-1">
                      <CardHeader className="py-3">
                        <div className="flex flex-wrap gap-2 mb-2">
                          {titleMatch && (
                            <Badge
                              variant="outline"
                              className="text-xs bg-yellow-100 dark:bg-yellow-900/30 border-yellow-200 dark:border-yellow-800"
                            >
                              <Search className="h-3 w-3 mr-1" />
                              {message("matchInTitle")}
                            </Badge>
                          )}
                        </div>
                        <h2 className="text-xl font-semibold font-heading line-clamp-2 group-hover:text-primary transition-colors">
                          <HighlightedText
                            text={devotional.title}
                            highlight={highlight}
                            highlightClassName="bg-yellow-200 dark:bg-yellow-800 rounded px-0.5"
                          />
                        </h2>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground mt-2">
                          <div className="flex items-center">
                            <Calendar className="h-3.5 w-3.5 mr-1 flex-shrink-0" />
                            <span className="font-content">{formatCalendarDate(devotional.date)}</span>
                          </div>
                          {devotional.author && (
                            <div className="flex items-center">
                              <User className="h-3.5 w-3.5 mr-1 flex-shrink-0" />
                              <span className="font-content">{devotional.author}</span>
                            </div>
                          )}
                        </div>
                      </CardHeader>
                      <CardContent className="py-0">
                        {contentMatch && (
                          <div className="mb-3 text-sm font-content leading-relaxed bg-muted/30 p-3 rounded-md border-l-2 border-primary/30">
                            <HighlightedText
                              text={devotional.searchText}
                              maxLength={250}
                              highlight={highlight}
                              highlightClassName="bg-yellow-200 dark:bg-yellow-800 rounded px-0.5"
                            />
                          </div>
                        )}
                        {!contentMatch && (
                          <p className="text-muted-foreground line-clamp-2 font-content mb-3">{devotional.reference}</p>
                        )}
                      </CardContent>
                      <CardFooter className="pt-0 pb-4">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-primary font-content group-hover:bg-primary/10 transition-colors"
                        >
                          {message("readMore")} <span className="ml-1 transition-transform group-hover:translate-x-1">→</span>
                        </Button>
                      </CardFooter>
                    </div>
                  </div>
                </Card>
              </Link>
            )
          })}
        </div>
      ) : (
        <div className="space-y-10">
          <div className="text-center py-16 bg-muted/30 rounded-lg border border-border/50">
            <div className="bg-primary/5 h-20 w-20 rounded-full flex items-center justify-center mx-auto mb-6">
              <Search className="h-10 w-10 text-primary/70" />
            </div>
            <h2 className="text-xl font-semibold mb-3 font-heading">{message("noResults")}</h2>
            <p className="text-muted-foreground font-content max-w-md mx-auto mb-6">
              {message("noSearchResults")}
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <Button asChild variant="outline">
                <Link href="/">{message("backHome")}</Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/archive">{message("viewAllDevotionals")}</Link>
              </Button>
            </div>
          </div>

          {/* Latest posts suggestions */}
          <div className="mt-8 border-t pt-8">

            <Suspense fallback={<div className="text-center">{message("loading")}</div>}>
              <LatestDevotionalsSuggestions />
            </Suspense>
          </div>
        </div>
      )}

      {/* Pagination */}
      {pagination.pageCount > 1 && (
        <div className="mt-10">
          <Pagination
            currentPage={pagination.page}
            totalPages={pagination.pageCount}
            baseUrl={`/search?q=${encodeURIComponent(query)}`}
          />
        </div>
      )}
    </main>
  )
}
