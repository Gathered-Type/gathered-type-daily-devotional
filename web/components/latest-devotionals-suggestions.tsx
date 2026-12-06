import { dateToUrlPath, formatCalendarDate } from "@/lib/date-utils"
import { message } from "@/lib/i18n"

import { Card, CardContent } from "@/components/ui/card"
import { fetchDevotionalList } from "@/lib/api"
import { ErrorFallbackImage } from "@/components/error-fallback-image"

// This component can be async since it's not a special page
export async function LatestDevotionalsSuggestions() {
  // Fetch the 3 latest devotionals to suggest
  const latestDevotionals = await fetchDevotionalList(3)

  if (latestDevotionals.length === 0) {
    return null
  }

  return (
    <div>
      <h3 className="text-xl md:text-2xl font-bold mb-6 font-heading text-center">{message("latestDevotionals")}</h3>
      <div className="grid gap-6 md:grid-cols-3">
        {latestDevotionals.map((devotional) => {
          // Use the actual date from the devotional
          const itemPath = `${dateToUrlPath(devotional.date)}/${encodeURIComponent(devotional.slug)}`

          return (
            <a key={devotional.id} href={itemPath} className="block">
              <Card className="h-full hover:bg-muted/50 transition-colors overflow-hidden border dark:border-border">
                <div className="relative aspect-[16/9] w-full">
                  {devotional.featuredImage ? (
                    <ErrorFallbackImage
                      src={devotional.featuredImage}
                      fallbackSrc="/devotional-art.svg"
                      alt={devotional.title}
                      fill
                      className="object-cover"
                      sizes="(max-width: 768px) 100vw, (max-width: 1024px) 33vw, 300px"
                    />
                  ) : (
                    <ErrorFallbackImage
                      src="/devotional-art.svg"
                      fallbackSrc="/devotional-art.svg"
                      alt=""
                      fill
                      className="object-cover"
                      sizes="(max-width: 768px) 100vw, (max-width: 1024px) 33vw, 300px"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-background/80 to-transparent" />
                  <div className="absolute bottom-0 left-0 right-0 p-4">
                    <h2 className="text-lg font-semibold line-clamp-1 text-foreground drop-shadow-sm font-heading">
                      {devotional.title}
                    </h2>
                  </div>
                </div>
                <CardContent className="p-4">
                  <p className="text-xs text-muted-foreground mb-2">
                    {formatCalendarDate(devotional.date)}
                  </p>
                  <p className="text-sm text-muted-foreground line-clamp-2 font-content">{devotional.reference}</p>
                </CardContent>
              </Card>
            </a>
          )
        })}
      </div>
    </div>
  )
}
