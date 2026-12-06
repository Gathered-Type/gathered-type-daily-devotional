import { formatInTimeZone, fromZonedTime } from "date-fns-tz"
import { addDays, format, parseISO } from "date-fns"

export const PUBLICATION_TIMEZONE = process.env.SITE_TIMEZONE?.trim() || "UTC"

// Keep the calendar day separate from the publication instant.
export function publicationDay(instant: string | Date, timezone = PUBLICATION_TIMEZONE): string {
  return formatInTimeZone(instant, timezone, "yyyy-MM-dd")
}

export function publicationDayBounds(day: string, timezone = PUBLICATION_TIMEZONE) {
  const followingDay = format(addDays(parseISO(day), 1), "yyyy-MM-dd")
  return {
    startUTC: fromZonedTime(`${day}T00:00:00`, timezone).toISOString(),
    nextUTC: fromZonedTime(`${followingDay}T00:00:00`, timezone).toISOString(),
  }
}
