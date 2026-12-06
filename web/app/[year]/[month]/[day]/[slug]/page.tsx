import Link from "next/link"
import { format } from "date-fns"
import { notFound, permanentRedirect } from "next/navigation"
import { Button } from "@/components/ui/button"
import { DayNavigation } from "@/components/day-navigation"
import { DevotionalCard } from "@/components/devotional-card"
import { JsonLd } from "@/components/json-ld"
import {
  fetchDevotionalBySlug,
  fetchDevotionalsByDate,
  fetchLatestPostDate,
  fetchNextDevotional,
  fetchPreviousDevotional,
  getDevotionalTimeOfDay,
} from "@/lib/api"
import { dateToUrlPath, parseCalendarDay } from "@/lib/date-utils"
import { message } from "@/lib/i18n"
import { contentLocale } from "@/lib/i18n/locale"
import { constructMetadata } from "@/lib/metadata"
import { absoluteUrl, siteConfig } from "@/lib/site-config"

export const revalidate = 21600

interface DevotionalPageProps {
  params: Promise<{ year: string; month: string; day: string; slug: string }>
}

export async function generateMetadata({ params }: DevotionalPageProps) {
  const { slug } = await params
  const devotional = await fetchDevotionalBySlug(slug)
  if (!devotional) return constructMetadata({ title: message("devotionalMissing"), noIndex: true })

  return constructMetadata({
    title: devotional.title,
    description: devotional.content.replace(/<[^>]*>/g, "").trim().slice(0, 160) || siteConfig.description,
    image: devotional.featuredImage,
    path: `${dateToUrlPath(devotional.date)}/${encodeURIComponent(devotional.slug)}`,
    keywords: [...devotional.tags, ...devotional.categories],
    type: "article",
  })
}

export default async function DevotionalPage({ params }: DevotionalPageProps) {
  const { year, month, day, slug } = await params
  const date = `${year}-${month}-${day}`
  if (!parseCalendarDay(date)) notFound()

  const [devotional, dayPosts, latest, previous, next] = await Promise.all([
    fetchDevotionalBySlug(slug),
    fetchDevotionalsByDate(date),
    fetchLatestPostDate(),
    fetchPreviousDevotional(date),
    fetchNextDevotional(date),
  ])

  if (!devotional) notFound()
  const path = `${dateToUrlPath(devotional.date)}/${encodeURIComponent(devotional.slug)}`
  if (devotional.date !== date) permanentRedirect(path)

  const url = absoluteUrl(path)
  const showTimeOfDay = dayPosts.length > 1
  const timeOfDay = showTimeOfDay ? getDevotionalTimeOfDay(devotional, dayPosts) : undefined

  return (
    <main className="container mx-auto max-w-6xl px-4 py-6 md:py-10">
      <JsonLd data={{
        "@context": "https://schema.org",
        "@type": "Article",
        headline: devotional.title,
        description: devotional.reference || undefined,
        image: absoluteUrl(devotional.featuredImage || siteConfig.ogImage),
        datePublished: devotional.datePublished,
        author: devotional.author ? { "@type": "Person", name: devotional.author } : undefined,
        publisher: { "@type": "Organization", name: siteConfig.name, logo: absoluteUrl(siteConfig.logo) },
        mainEntityOfPage: url,
        inLanguage: contentLocale.tag,
        keywords: [...devotional.tags, ...devotional.categories].join(", "),
      }} />
      <DayNavigation day={date} latest={latest ? format(latest, "yyyy-MM-dd") : undefined}
        previous={previous[0]?.date} next={next[0]?.date} />
      <DevotionalCard devotional={devotional} timeOfDay={timeOfDay} showTimeOfDay={showTimeOfDay} standalone />
      <div className="mt-8 flex flex-wrap justify-center gap-4">
        <Button asChild variant="outline"><Link href="/">{message("backHome")}</Link></Button>
        {showTimeOfDay && (
          <Button asChild variant="outline"><Link href={dateToUrlPath(date)}>{message("viewDay")}</Link></Button>
        )}
        <Button asChild variant="outline"><Link href="/archive">{message("viewArchive")}</Link></Button>
      </div>
    </main>
  )
}
