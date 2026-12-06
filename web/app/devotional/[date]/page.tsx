import { notFound, permanentRedirect } from "next/navigation"
import { dateToUrlPath, parseCalendarDay } from "@/lib/date-utils"

export default async function LegacyDevotionalDay({ params }: { params: Promise<{ date: string }> }) {
  const { date } = await params
  if (!parseCalendarDay(date)) notFound()
  permanentRedirect(dateToUrlPath(date))
}
