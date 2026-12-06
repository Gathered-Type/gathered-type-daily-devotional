import { dateToUrlPath, formatCalendarDate } from "@/lib/date-utils"
import { message } from "@/lib/i18n"
import Link from "next/link"
import { contentLocale } from "@/lib/i18n/locale"
import type { Devotional } from "@/lib/api"
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card"
import { TagsCategoriesSection } from "@/components/tags-categories-section"
import { DevotionalView } from "@/components/devotional-view"
import { AudioPlayerWrapper } from "@/components/audio-player-wrapper"
import { ErrorFallbackImage } from "@/components/error-fallback-image"

interface DevotionalCardProps {
  devotional: Devotional
  timeOfDay?: "morning" | "evening" | "none"
  standalone?: boolean
  showTimeOfDay?: boolean
}

export function DevotionalCard({
  devotional,
  timeOfDay,
  standalone = false,
  showTimeOfDay = true,
}: DevotionalCardProps) {
  const devotionalPath = `${dateToUrlPath(devotional.date)}/${encodeURIComponent(devotional.slug)}`
  const Heading = standalone ? "h1" : "h2"

  return (
    <Card className="mb-8 overflow-hidden border dark:border-border shadow-sm hover:shadow-md transition-shadow">
      {standalone && devotional.documentId && <DevotionalView documentId={devotional.documentId} />}
      {/* Time of day label */}
      {timeOfDay && timeOfDay !== "none" && showTimeOfDay && (
        <div className="bg-primary/10 px-4 py-2 border-b border-primary/20">
          <h2 className="text-xl font-semibold font-heading text-primary">
            {timeOfDay === "morning" ? message("morning") : message("evening")}
          </h2>
        </div>
      )}

      {/* Featured Image */}
      <div className="relative w-full h-[200px] sm:h-[300px] overflow-hidden">
        {devotional.featuredImage ? (
          <ErrorFallbackImage
            src={devotional.featuredImage}
            fallbackSrc="/devotional-art.svg"
            alt={devotional.title}
            fill
            className="object-cover"
            sizes="(max-width: 768px) 100vw, 768px"
            priority
          />
        ) : (
          <ErrorFallbackImage
            src="/devotional-art.svg"
            fallbackSrc="/devotional-art.svg"
            alt=""
            fill
            className="object-cover"
            sizes="(max-width: 768px) 100vw, 768px"
            priority
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-background/90 to-transparent" />
        <div className="absolute bottom-0 left-0 right-0 p-4 md:p-6">
          <Heading lang={contentLocale.tag} dir={contentLocale.direction} className="text-2xl md:text-3xl lg:text-4xl font-bold mb-2 text-foreground drop-shadow-sm">
            {standalone ? devotional.title : <Link href={devotionalPath}>{devotional.title}</Link>}
          </Heading>
        </div>
      </div>

      <CardHeader className="pt-6">
        <div className="flex items-center justify-between">
          {devotional.author && (
            <p className="text-base font-content">
              <span className="text-xl mr-2">{message("by")}</span>
              <span className="font-normal">{devotional.author}</span>
            </p>
          )}
          <p
            className={`text-base text-muted-foreground font-content ${
              !devotional.author ? "ml-auto" : ""
            }`}
          >
            {formatCalendarDate(devotional.date)}
          </p>
        </div>
      </CardHeader>

      <CardContent>
        <div className="space-y-6">
          {devotional.audioFile && (
            <AudioPlayerWrapper audioUrl={`/api/audio/${encodeURIComponent(devotional.slug)}`} title={devotional.title} documentId={devotional.documentId} />
          )}

          <div
            lang={contentLocale.tag} dir={contentLocale.direction}
            className="prose prose-lg max-w-none dark:prose-invert font-content"
            dangerouslySetInnerHTML={{ __html: devotional.content }}
          />

          {(devotional.reference || devotional.verse) && (
            <div className="pt-4 border-t">
              <h4 className="font-bold mb-2 font-heading text-xl md:text-2xl">{message("dailyScripture")}</h4>
              {devotional.reference && <p className="font-medium">{devotional.reference}</p>}
              {devotional.verse && <p className="text-lg font-content">{devotional.verse}</p>}
            </div>
          )}

          {devotional.yearlyReading && (
            <div className="pt-4 border-t">
              <h4 className="font-bold mb-2 font-heading text-xl md:text-2xl">{message("yearlyReading")}</h4>
              <p className="text-lg font-content">{devotional.yearlyReading}</p>
            </div>
          )}

          <TagsCategoriesSection tags={devotional.tags} categories={devotional.categories} />
        </div>
      </CardContent>

      {!standalone && (
        <CardFooter className="flex flex-col sm:flex-row gap-4 justify-center border-t pt-6">
          <Link href={devotionalPath} className="w-full sm:w-auto">
            <div className="text-primary hover:underline text-center font-content text-lg">
              {message("readMore")}
            </div>
          </Link>
        </CardFooter>
      )}
    </Card>
  )
}
