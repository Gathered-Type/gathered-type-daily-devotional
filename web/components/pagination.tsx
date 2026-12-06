import Link from "next/link"
import { ChevronLeft, ChevronRight, MoreHorizontal } from "lucide-react"
import { Button } from "@/components/ui/button"
import { formatNumber } from "@/lib/date-utils"
import { message } from "@/lib/i18n"

interface PaginationProps {
  currentPage: number
  totalPages: number
  baseUrl: string
}

export function Pagination({ currentPage, totalPages, baseUrl }: PaginationProps) {
  if (totalPages <= 1) return null

  const [path, query] = baseUrl.split("?")
  const params = new URLSearchParams(query)
  const href = (page: number) => {
    params.set("page", String(page))
    return `${path}?${params}`
  }
  const firstMiddle = Math.max(2, currentPage - 1)
  const lastMiddle = Math.min(totalPages - 1, currentPage + 1)
  const middle = Array.from({ length: Math.max(0, lastMiddle - firstMiddle + 1) }, (_, index) => firstMiddle + index)
  const pages = [1, ...(firstMiddle > 2 ? ["before"] : []), ...middle, ...(lastMiddle < totalPages - 1 ? ["after"] : []), totalPages]

  return (
    <nav aria-label={message("pagination")} className="mt-8 flex flex-wrap items-center justify-center gap-2">
      {currentPage > 1 && (
        <Button asChild variant="outline" size="icon">
          <Link href={href(currentPage - 1)} aria-label={message("previousPage")}><ChevronLeft aria-hidden /></Link>
        </Button>
      )}
      {pages.map((page) => typeof page === "number" ? (
        <Button key={page} asChild size="icon" variant={currentPage === page ? "default" : "outline"}>
          <Link href={href(page)} aria-current={currentPage === page ? "page" : undefined}>{formatNumber(page)}</Link>
        </Button>
      ) : (
        <span key={page} className="px-1 text-muted-foreground"><MoreHorizontal className="size-4" aria-label={message("morePages")} /></span>
      ))}
      {currentPage < totalPages && (
        <Button asChild variant="outline" size="icon">
          <Link href={href(currentPage + 1)} aria-label={message("nextPage")}><ChevronRight aria-hidden /></Link>
        </Button>
      )}
    </nav>
  )
}
