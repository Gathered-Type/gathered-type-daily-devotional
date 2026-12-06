import { format, isValid, parseISO } from "date-fns"
import { khmerMonths, khmerWeekdaysShort } from "./i18n/km-calendar.ts"
import { siteLocale } from "./i18n/locale.ts"

export function dateToUrlPath(date: Date | string): string {
  const day = typeof date === "string" ? date : format(date, "yyyy-MM-dd")
  return `/${day.replaceAll("-", "/")}`
}

export function parseCalendarDay(day: string): Date | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day.startsWith("0000")) return undefined
  const date = parseISO(day)
  return isValid(date) && format(date, "yyyy-MM-dd") === day ? date : undefined
}

const numberFormatter = new Intl.NumberFormat(siteLocale.tag, { numberingSystem: siteLocale.numberingSystem })
const dateNumberFormatter = new Intl.NumberFormat(siteLocale.tag, {
  numberingSystem: siteLocale.numberingSystem,
  useGrouping: false,
})

export const formatNumber = (value: number) => numberFormatter.format(value)

const calendarFormats = {
  date: { dateStyle: "long" },
  month: { month: "long", year: "numeric" },
  weekday: { weekday: "short" },
} satisfies Record<string, Intl.DateTimeFormatOptions>

export function formatCalendarDate(day: Date | string, style: keyof typeof calendarFormats = "date") {
  const key = typeof day === "string" ? day : format(day, "yyyy-MM-dd")
  const date = new Date(`${key}T00:00:00Z`)

  if (siteLocale.language === "km") {
    if (style === "weekday") return khmerWeekdaysShort[date.getUTCDay()]
    const month = khmerMonths[date.getUTCMonth()]
    const year = dateNumberFormatter.format(date.getUTCFullYear())
    if (style === "month") return `${month} ${year}`
    return `${dateNumberFormatter.format(date.getUTCDate())} ${month} ${year}`
  }

  return new Intl.DateTimeFormat(siteLocale.tag, {
    calendar: "gregory",
    numberingSystem: siteLocale.numberingSystem,
    timeZone: "UTC",
    ...calendarFormats[style],
  }).format(date)
}
