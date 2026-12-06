import Link from "next/link"
import { DayNavigation } from "@/components/day-navigation"
import { DevotionalCard } from "@/components/devotional-card"
import { ErrorFallbackImage } from "@/components/error-fallback-image"
import { fetchDevotionalList, fetchDevotionalsByDate, groupDevotionalsByTimeOfDay } from "@/lib/api"
import { dateToUrlPath, formatCalendarDate } from "@/lib/date-utils"
import { message } from "@/lib/i18n"
import { publicationDay } from "@/lib/publication-date"
import { siteConfig } from "@/lib/site-config"

export const revalidate = 900

export default async function Home() {
  const today = publicationDay(new Date())
  const [todayPosts, posts] = await Promise.all([fetchDevotionalsByDate(today), fetchDevotionalList(10, today)])
  const current = todayPosts[0] ?? posts[0]

  if (!current) {
    return (
      <main className="container mx-auto max-w-5xl px-4 py-10">
        <div className="overflow-hidden rounded-xl border bg-card md:grid md:grid-cols-2">
          <div className="p-6 md:p-9">
            <h1 className="text-3xl font-heading">{siteConfig.name}</h1>
            <p className="mt-4 text-base text-muted-foreground">{message("noDevotionals")}</p>
          </div>
          <div className="relative aspect-video">
            <ErrorFallbackImage src="/devotional-art.svg" fallbackSrc="/devotional-art.svg" alt="" fill className="object-cover" sizes="(max-width: 768px) 100vw, 50vw" />
          </div>
        </div>
      </main>
    )
  }

  const sameDay = todayPosts.length ? todayPosts : await fetchDevotionalsByDate(current.date)
  const { morning, evening } = groupDevotionalsByTimeOfDay(sameDay)
  const showTimeOfDay = sameDay.length > 1
  const recent = posts.filter((post) => post.date !== current.date).slice(0, 3)

  return (
    <main className="container mx-auto max-w-6xl px-4 py-6 md:py-10">
      <h1 className="sr-only">{siteConfig.name}</h1>
      <DayNavigation day={current.date} previous={recent[0]?.date} />

      <div className="space-y-8">
        {morning.map((devotional) => (
          <DevotionalCard key={devotional.id} devotional={devotional} timeOfDay="morning" showTimeOfDay={showTimeOfDay} />
        ))}
        {evening.map((devotional) => (
          <DevotionalCard key={devotional.id} devotional={devotional} timeOfDay="evening" showTimeOfDay={showTimeOfDay} />
        ))}
      </div>

      {recent.length > 0 && (
        <section className="mt-12">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-2xl font-heading">{message("latestDevotionals")}</h2>
            <Link href="/archive" className="text-base text-primary hover:underline">{message("viewAll")} →</Link>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {recent.map((post) => (
              <Link key={post.id} href={`${dateToUrlPath(post.date)}/${encodeURIComponent(post.slug)}`}
                className="group block overflow-hidden rounded-xl border bg-card">
                <div className="relative aspect-video overflow-hidden">
                  <ErrorFallbackImage src={post.featuredImage ?? "/devotional-art.svg"} fallbackSrc="/devotional-art.svg"
                    alt="" fill className="object-cover" sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" />
                </div>
                <div className="p-4">
                  <h3 className="text-lg font-heading group-hover:text-primary">{post.title}</h3>
                  <time dateTime={post.date} className="text-sm text-muted-foreground">{formatCalendarDate(post.date)}</time>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </main>
  )
}
