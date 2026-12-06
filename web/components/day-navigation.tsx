import Link from "next/link"
import { Button } from "@/components/ui/button"
import { DatePicker } from "@/components/date-picker"
import { dateToUrlPath } from "@/lib/date-utils"
import { message } from "@/lib/i18n"

interface DayNavigationProps {
  day: string
  latest?: string
  previous?: string
  next?: string
}

export function DayNavigation({ day, latest, previous, next }: DayNavigationProps) {
  const previousLabel = <><span aria-hidden>←</span> {message("previousDay")}</>
  const nextLabel = <>{message("nextDay")} <span aria-hidden>→</span></>

  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
      {previous ? (
        <Button asChild variant="outline" size="sm" className="gap-2"><Link href={dateToUrlPath(previous)}>{previousLabel}</Link></Button>
      ) : (
        <Button variant="outline" size="sm" className="gap-2" disabled>{previousLabel}</Button>
      )}
      <div className="order-first z-10 w-full sm:order-none sm:w-auto">
        <DatePicker key={day} selectedDay={day} maxDay={latest} />
      </div>
      {next ? (
        <Button asChild variant="outline" size="sm" className="gap-2"><Link href={dateToUrlPath(next)}>{nextLabel}</Link></Button>
      ) : (
        <Button variant="outline" size="sm" className="gap-2" disabled>{nextLabel}</Button>
      )}
    </div>
  )
}
