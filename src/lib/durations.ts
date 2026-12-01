export type StepPart = {
  text: string

  /** Set when this part names a duration that can start a timer. */
  seconds?: number
}

const UNITS: Record<string, number> = {
  sekund: 1,
  sekunda: 1,
  sekunde: 1,
  sekundi: 1,
  sek: 1,
  min: 60,
  minut: 60,
  minuta: 60,
  minute: 60,
  minuti: 60,
  sat: 3600,
  sata: 3600,
  sati: 3600,
  h: 3600,
}

// "40 minuta", "20-25 min", "1,5 sat", plus the spoken "pola sata" and "sat vremena". A range
// counts to its upper bound: the cook checks early, the timer reminds at the latest.
const DURATION =
  /(\d+(?:[.,]\d+)?)(?:\s*[-–]\s*(\d+(?:[.,]\d+)?))?\s*(sekundi|sekunde|sekunda|sekund|sek\.?|minuta|minute|minuti|minut|min\.?|sata|sati|sat|h)(?![\p{L}\d])|\b(pola sata|sat vremena)(?![\p{L}])/giu

const MAX_SECONDS = 24 * 3600

/** Splits a step into plain text and durations; durations over a day stay plain text. */
export function splitDurations(text: string): StepPart[] {
  const parts: StepPart[] = []
  let last = 0
  for (const match of text.matchAll(DURATION)) {
    const [whole, from, to, unit, phrase] = match
    const seconds = phrase
      ? phrase.toLowerCase() === "pola sata"
        ? 1800
        : 3600
      : Math.round(Number((to ?? from).replace(",", ".")) * UNITS[unit.toLowerCase().replace(".", "")])
    if (!seconds || seconds > MAX_SECONDS) continue
    if (match.index > last) parts.push({ text: text.slice(last, match.index) })
    parts.push({ text: whole, seconds })
    last = match.index + whole.length
  }
  if (last < text.length) parts.push({ text: text.slice(last) })
  return parts
}

/** "05:00", "1:05:00". */
export function formatClock(totalSeconds: number) {
  const seconds = Math.max(0, Math.ceil(totalSeconds))
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  const pad = (value: number) => String(value).padStart(2, "0")
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`
}

/** Preparation time in words: "45 min", "2 h", "2 h 30 min". */
export function formatMinutes(total: number) {
  const minutes = Math.max(0, Math.round(total))
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h === 0) return `${m} min`
  return m === 0 ? `${h} h` : `${h} h ${m} min`
}
