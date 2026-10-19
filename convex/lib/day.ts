import { fail } from "./access"

export const DAY_MS = 24 * 60 * 60 * 1000

/** A calendar day as "YYYY-MM-DD", validated; returns its UTC midnight. */
export function parseDay(day: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day)
  const time = match ? Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])) : NaN
  if (
    !match ||
    Number.isNaN(time) ||
    new Date(time).toISOString().slice(0, 10) !== day ||
    Number(match[1]) < 2000 ||
    Number(match[1]) > 2100
  )
    fail("VALIDATION_FAILED", "Datum nije ispravan.")
  return time
}

/** The calendar day of `at` in `timeZone`, as "YYYY-MM-DD". */
export function dayIn(at: number, timeZone: string) {
  // en-CA writes dates as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(at)
}
