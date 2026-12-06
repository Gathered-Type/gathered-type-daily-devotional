import Link from "next/link"
import { format } from "date-fns"
import { notFound } from "next/navigation"
import { Button } from "@/components/ui/button"
import { DevotionalCard } from "@/components/devotional-card"
import { DayNavigation } from "@/components/day-navigation"
import {
  fetchDevotionalsByDate,
  fetchLatestPostDate,
  fetchNextDevotional,
  fetchPreviousDevotional,
  groupDevotionalsByTimeOfDay,
} from "@/lib/api"
import { dateToUrlPath, formatCalendarDate, parseCalendarDay } from "@/lib/date-utils"
import { message } from "@/lib/i18n"
import { constructMetadata } from "@/lib/metadata"

export const revalidate = 21600

interface DayPageProps {
  params: Promise<{ year: string; month: string; day: string }>
}

export async function generateMetadata({ params }: DayPageProps) {
  const { year, month, day } = await params
  const date = `${year}-${month}-${day}`
  if (!parseCalendarDay(date)) return constructMetadata({ title: message("devotionalMissing"), noIndex: true })

  const posts = await fetchDevotionalsByDate(date)
  if (!posts.length) return constructMetadata({ title: message("noDevotionalThatDay"), noIndex: true })

  return constructMetadata({
    title: message("onDate", formatCalendarDate(date)),
    path: dateToUrlPath(date),
    image: posts.find((post) => post.featuredImage)?.featuredImage,
  })
}

export default async function DayPage({ params }: DayPageProps) {
  const { year, month, day } = await params
  const date = `${year}-${month}-${day}`
  if (!parseCalendarDay(date)) notFound()

  const [posts, latest, previous, next] = await Promise.all([
    fetchDevotionalsByDate(date),
    fetchLatestPostDate(),
    fetchPreviousDevotional(date),
    fetchNextDevotional(date),
  ])
  if (!posts.length) notFound()

  const { morning, evening } = groupDevotionalsByTimeOfDay(posts)
  const showTimeOfDay = posts.length > 1

  return (
    <main className="container mx-auto max-w-6xl px-4 py-6 md:py-10">
      <h1 className="sr-only">{message("onDate", formatCalendarDate(date))}</h1>
      <DayNavigation day={date} latest={latest ? format(latest, "yyyy-MM-dd") : undefined}
        previous={previous[0]?.date} next={next[0]?.date} />
      {morning.map((devotional) => (
        <DevotionalCard key={devotional.id} devotional={devotional} timeOfDay="morning" showTimeOfDay={showTimeOfDay} />
      ))}
      {evening.map((devotional) => (
        <DevotionalCard key={devotional.id} devotional={devotional} timeOfDay="evening" showTimeOfDay={showTimeOfDay} />
      ))}
      <div className="mt-8 flex justify-center">
        <Button asChild variant="outline"><Link href="/">{message("backHome")}</Link></Button>
      </div>
    </main>
  )
}
