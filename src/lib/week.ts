const DAY_NAMES = ["Nedelja", "Ponedeljak", "Utorak", "Sreda", "Četvrtak", "Petak", "Subota"]

export const MONTHS = ["jan", "feb", "mar", "apr", "maj", "jun", "jul", "avg", "sep", "okt", "nov", "dec"]

/** A local calendar day as "YYYY-MM-DD" (not UTC, so late evenings stay on the same day). */
export function isoDay(date: Date) {
  const pad = (value: number) => String(value).padStart(2, "0")
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function fromIso(day: string) {
  const [year, month, date] = day.split("-").map(Number)
  return new Date(year, month - 1, date)
}

export function addDays(day: string, count: number) {
  const date = fromIso(day)
  date.setDate(date.getDate() + count)
  return isoDay(date)
}

/** The Monday that starts the week of `date`. */
export function mondayOf(date = new Date()) {
  const day = isoDay(date)
  return addDays(day, -((fromIso(day).getDay() + 6) % 7))
}

/** "Ponedeljak, 19. okt." */
export function dayLabel(day: string) {
  const date = fromIso(day)
  return `${DAY_NAMES[date.getDay()]}, ${date.getDate()}. ${MONTHS[date.getMonth()]}.`
}

/** "19–25. okt." or "27. okt. – 2. nov." */
export function weekLabel(start: string) {
  const first = fromIso(start)
  const last = fromIso(addDays(start, 6))
  return first.getMonth() === last.getMonth()
    ? `${first.getDate()}–${last.getDate()}. ${MONTHS[last.getMonth()]}.`
    : `${first.getDate()}. ${MONTHS[first.getMonth()]}. – ${last.getDate()}. ${MONTHS[last.getMonth()]}.`
}
