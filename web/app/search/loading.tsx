import { message } from "@/lib/i18n"
import { Skeleton } from "@/components/ui/skeleton"
import { Card, CardContent, CardHeader, CardFooter } from "@/components/ui/card"
import { SearchBar } from "@/components/search-bar"

export default function SearchLoading() {
  return (
    <main className="container mx-auto px-4 py-8 md:py-12 max-w-full lg:max-w-6xl">
      <div className="mb-8">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
          <Skeleton className="h-10 w-48" />
          <div className="w-full md:w-auto md:min-w-[300px]">
            <SearchBar placeholder={message("searchPlaceholder")} disabled />
          </div>
        </div>

        <Skeleton className="h-16 w-full rounded-lg" />
      </div>

      <div className="space-y-6">
        {Array.from({ length: 3 }).map((_, i) => (
          <Card key={i} className="overflow-hidden border dark:border-border">
            <div className="md:flex">
              <Skeleton className="w-full md:w-48 h-48 md:h-auto rounded-none" />
              <div className="flex-1">
                <CardHeader className="py-3">
                  <Skeleton className="h-5 w-24 mb-2" />
                  <Skeleton className="h-7 w-full mb-2" />
                  <Skeleton className="h-4 w-3/4" />
                </CardHeader>
                <CardContent className="py-0">
                  <Skeleton className="h-24 w-full rounded-md" />
                </CardContent>
                <CardFooter className="pt-0 pb-4">
                  <Skeleton className="h-8 w-24" />
                </CardFooter>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </main>
  )
}
