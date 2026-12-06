"use client"

import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { CalendarIcon, ChevronLeft, ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { dateToUrlPath, formatCalendarDate, formatNumber } from "@/lib/date-utils"
import { message } from "@/lib/i18n"
import { siteLocale } from "@/lib/i18n/locale"

const locale = new Intl.Locale(siteLocale.tag) as Intl.Locale & {
  getWeekInfo?: () => { firstDay: number }
  weekInfo?: { firstDay: number }
}
const firstWeekday = (locale.getWeekInfo?.().firstDay ?? locale.weekInfo?.firstDay ?? 7) % 7
const weekdayDates = Array.from({ length: 7 }, (_, index) => {
  // January 7, 2024, was a Sunday.
  const day = 7 + (firstWeekday + index) % 7
  return `2024-01-${String(day).padStart(2, "0")}`
})

function dayKey(date: Date) {
  return date.toISOString().slice(0, 10)
}

function shiftMonth(month: string, offset: number) {
  const date = new Date(`${month}T00:00:00Z`)
  date.setUTCMonth(date.getUTCMonth() + offset)
  return dayKey(date)
}

export function DatePicker({ selectedDay, maxDay = selectedDay }: { selectedDay: string; maxDay?: string }) {
  const [month, setMonth] = useState(() => `${selectedDay.slice(0, 7)}-01`)
  const [open, setOpen] = useState(false)
  const host = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const router = useRouter()

  useEffect(() => {
    if (!open) return
    const dismiss = (event: PointerEvent) => {
      if (event.target instanceof Node && !host.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener("pointerdown", dismiss)
    return () => document.removeEventListener("pointerdown", dismiss)
  }, [open])

  const first = new Date(`${month}T00:00:00Z`)
  const leading = (first.getUTCDay() - firstWeekday + 7) % 7
  const days = Array.from({ length: 42 }, (_, index) => {
    const day = new Date(first)
    day.setUTCDate(index - leading + 1)
    return day
  })
  const nextMonth = shiftMonth(month, 1)

  const select = (day: string) => {
    setOpen(false)
    router.push(dateToUrlPath(day))
  }
  const close = () => {
    setOpen(false)
    trigger.current?.focus()
  }

  return (
    <div ref={host} className="relative" onKeyDown={(event) => { if (event.key === "Escape" && open) close() }}>
      <Button ref={trigger} variant="outline" className="w-full justify-start gap-2 font-normal" aria-expanded={open}
        onClick={() => setOpen(!open)}>
        <CalendarIcon aria-hidden />
        <span className="font-heading">{formatCalendarDate(selectedDay)}</span>
      </Button>

      {open && (
        <div className="absolute start-1/2 top-full mt-2 w-[300px] max-w-[calc(100vw-24px)] -translate-x-1/2 rounded-lg border bg-popover shadow-lg rtl:translate-x-1/2">
          <div className="flex items-center justify-between border-b p-3">
            <Button variant="ghost" size="icon" onClick={() => setMonth(shiftMonth(month, -1))}
              disabled={month === "0001-01-01"} aria-label={message("previousMonth")}><ChevronLeft aria-hidden /></Button>
            <h2 className="text-base">{formatCalendarDate(month, "month")}</h2>
            <Button variant="ghost" size="icon" onClick={() => setMonth(nextMonth)} disabled={nextMonth > maxDay}
              aria-label={message("nextMonth")}><ChevronRight aria-hidden /></Button>
          </div>
          <div className="grid grid-cols-7 gap-1 p-3 text-center">
            {weekdayDates.map((day) => (
              <span key={day} className="py-1 text-xs text-muted-foreground">
                {formatCalendarDate(day, "weekday")}
              </span>
            ))}
            {days.map((date) => {
              const day = dayKey(date)
              const disabled = day.slice(0, 7) !== month.slice(0, 7) || day > maxDay
              return (
                <Button key={day} size="icon" variant={day === selectedDay ? "default" : "ghost"}
                  className="h-8 w-8 rounded-full" disabled={disabled} aria-pressed={day === selectedDay}
                  aria-label={formatCalendarDate(day)} onClick={() => select(day)}>
                  {formatNumber(date.getUTCDate())}
                </Button>
              )
            })}
          </div>
          <div className="flex items-center justify-between border-t p-3">
            <Button variant="outline" size="sm" onClick={() => select(maxDay)}>{message("latest")}</Button>
            <Button size="sm" onClick={close}>{message("close")}</Button>
          </div>
        </div>
      )}
    </div>
  )
}
