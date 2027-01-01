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

// Space within one line; a number never continues on the next line.
const GAP = String.raw`[^\S\n]`

// The slash of a fraction: "/", the fraction slash "⁄" and the division slash "∕", with or without
// spaces around it, as photographed and transcribed recipes write it.
const SLASH = String.raw`${GAP}*[/⁄∕]${GAP}*`

const FRACTION = String.raw`\d+${SLASH}\d+`

// A number of units: "40", "1,5", "1/2", "1 / 2", "1⁄2", "1 1/2", "½", "1½". A fraction counts
// whole, so the "2" of "1/2 sata" never becomes a timer of its own.
const NUMBER = String.raw`\d+${GAP}+${FRACTION}|\d+${GAP}*[½¼¾]|${FRACTION}|[½¼¾]|\d+(?:[.,]\d+)?`

const HOUR = String.raw`(?:sata|sati|sat|h)`
const MINUTE = String.raw`(?:minuta|minute|minuti|minut|min\.?)`
const SECOND = String.raw`(?:sekundi|sekunde|sekunda|sekund|sek\.?)`

// Dashes that make a range only without spaces around them: the other hyphens, the figure dash, the
// em dash and the minus sign. Between spaces they are punctuation, as in "na 180 — 20 minuta".
const TIGHT_DASH = String.raw`[\u2010-\u2012—\u2212]`

const RANGE = String.raw`(?:${GAP}*[-–]${GAP}*|${TIGHT_DASH})`

// The number in front of a later part: "20", "20-30", "1/2".
const COUNT = String.raw`(?:${NUMBER})(?:${RANGE}(?:${NUMBER}))?${GAP}*`

// The start of a fraction that cannot be read, up to its last slash: "1/2/" in "1/2/3-4 sata", "½/" in
// "½/3 sata". It is not one when a readable fraction follows ("na 180/200 1/2 sata" is half an hour)
// or when the line ends after it. The number of slashes is limited to keep matching fast.
const PIECE_OF_BROKEN = String.raw`(?:(?:\d+${GAP}*)?[½¼¾⅐-⅞]|\d+(?:[.,]\d+)?)`
const BROKEN = String.raw`(?:\d+${GAP}+)?(?!${FRACTION}${GAP}+(?:${FRACTION}|[½¼¾]))${PIECE_OF_BROKEN}(?:${SLASH}${PIECE_OF_BROKEN}){0,8}${SLASH}(?!(?:${NUMBER})${GAP}*\n)`

// Whole units after the hours: the "min" of "20 min" and of "20min30sek", not of "20 mineralnih".
const MINUTES_END = String.raw`${MINUTE}(?:${COUNT}${SECOND})?(?![\p{L}\d])`
const SECONDS_END = String.raw`${SECOND}(?![\p{L}\d])`

// "sat i po", "2 sata ipo". Written apart, "i po" counts only before punctuation, the end of the
// line or a small word: "1 sat i po potrebi doliti vodu" is one hour.
const HALF = String.raw`${GAP}+(?:ipo(?!\p{L})|i${GAP}+po(?=${GAP}*(?:$|[\n.,;:!?()–—-])|${GAP}+(?:na|u|pod|dok|da|pa|i|ili|do|uz|sa|bez|od)(?!\p{L})))`

// "40 minuta", "20-25 min", "1,5 sat", "1/2 sata", "2 sata i po". A number never starts right after
// a digit or after a slash, even one followed by spaces: a fraction the pattern does not read stays
// plain text instead of timing its denominator. Such a fraction in front of a duration
// ("1/2/3-4 sata") is matched with it as unread, tried only after the readable forms, so that no part
// of it is timed on its own. Only minutes or seconds may follow without a space, as in "1h20min".
const COUNTED = String.raw`(?<!\d)(?<![/⁄∕]\s*)(?<unread>${BROKEN})??(?<from>${NUMBER})(?:(?:\s*[-–]\s*|${TIGHT_DASH})(?<to>${NUMBER}))?\s*(?<unit>${SECOND}|${MINUTE}|${HOUR})(?!\p{L}|(?=\d)(?!${COUNT}(?:${MINUTES_END}|${SECONDS_END})))(?<half>${HALF})?`

const PHRASE = String.raw`(?<!\p{L})(?<phrase>pola sata|sat vremena)(?!\p{L})`

// "sat" and "minut" without a number count as one, but only in "sat i po" or in front of the rest of
// a longer duration, as in "sat i 20 minuta": alone they are ordinary words.
const REST = String.raw`${GAP}+i${GAP}+${COUNT}`
const SINGLE = String.raw`(?<![\p{L}\p{N}]|\p{N}${GAP}*)(?:(?<one>sat|minut)${HALF}|(?<head>sat(?=${REST}${MINUTES_END})|minut(?=${REST}${SECONDS_END})))`

const DURATION = new RegExp(`${COUNTED}|${PHRASE}|${SINGLE}`, "giu")

// What may stand between the parts of "1 sat i 20 minuta", "2 h 30 min" and "1h20min".
const JOINED = new RegExp(`^(?:${GAP}+i${GAP}+|${GAP}*)$`, "iu")

// "dva sata i 20 minuta": the hours were not read, so the minutes alone would be a wrong timer.
// Keyed by the unit of the part that was read.
const UNREAD_HEAD: Record<number, RegExp> = {
  60: new RegExp(String.raw`(?<!\p{L})${HOUR}${GAP}+i${GAP}+$`, "iu"),
  1: new RegExp(String.raw`(?<!\p{L})${MINUTE}${GAP}+i${GAP}+$`, "iu"),
}

const FRACTIONS: Record<string, number> = { "½": 0.5, "¼": 0.25, "¾": 0.75 }

const PIECE = new RegExp(String.raw`${FRACTION}|[½¼¾]|\d+(?:[.,]\d+)?`, "gu")

/** "1 1/2" → 1.5, "½" → 0.5, "1,5" → 1.5; a zero denominator gives Infinity or NaN ("0/0"). */
function parseNumber(value: string) {
  let total = 0
  for (const [piece] of value.matchAll(PIECE)) {
    if (piece in FRACTIONS) total += FRACTIONS[piece]
    else if (/[/⁄∕]/u.test(piece)) {
      const [top, bottom] = piece.split(/[/⁄∕]/u)
      total += Number(top) / Number(bottom)
    } else total += Number(piece.replace(",", "."))
  }
  return total
}

const MAX_SECONDS = 24 * 3600

type Duration = {
  start: number
  end: number
  unit: number

  /** NaN when the duration cannot be read; whatever joins it cannot be read either. */
  seconds: number

  /** "sat" or "minut" without a number, which is a duration only once the rest joins it. */
  open: boolean
}

/** Reads one part; a range counts to its upper bound: the timer reminds at the latest. */
function readDuration(match: RegExpMatchArray): Duration {
  const { unread, from, to, unit, half, phrase, one, head } = match.groups!
  const start = match.index!
  const end = start + match[0].length
  if (phrase) {
    // Nothing joins half an hour (unit 0): "pola sata i 10 minuta" stays two timers.
    const [size, seconds] = phrase.toLowerCase() === "pola sata" ? [0, 1800] : [3600, 3600]
    return { start, end, unit: size, seconds, open: false }
  }
  const size = UNITS[(unit ?? one ?? head).toLowerCase().replace(".", "")]
  const count = from ? parseNumber(to ?? from) : 1
  const seconds = Math.round((count + (half || one ? 0.5 : 0)) * size)
  // A range is read only when its ends are in order: not "1-1/2 sata" meant as one and a half, nor
  // "0/0-2 sata", whose lower end is NaN and compares false with everything.
  const unordered = to && !(parseNumber(from) <= parseNumber(to))
  return {
    start,
    end,
    unit: size,
    seconds: unread || unordered || !Number.isFinite(seconds) ? NaN : seconds,
    open: Boolean(head),
  }
}

/** Splits a step into plain text and durations; durations over a day stay plain text. */
export function splitDurations(text: string): StepPart[] {
  const found: Duration[] = []
  let read = 0
  for (const match of text.matchAll(DURATION)) {
    const next = readDuration(match)
    const between = text.slice(read, next.start)
    read = next.end
    if (UNREAD_HEAD[next.unit]?.test(between)) next.seconds = NaN
    const before = found.at(-1)
    // "1 sat i 20 minuta": hours and minutes side by side on one line are one duration. Hours and
    // seconds stay two timers, unless one of them cannot be read: then neither is.
    if (
      before &&
      (before.unit === next.unit * 60 ||
        (before.unit === next.unit * 3600 && Number.isNaN(before.seconds + next.seconds))) &&
      !(next.seconds >= before.unit) &&
      JOINED.test(between) &&
      !text.slice(before.start, next.end).includes("\n")
    ) {
      before.end = next.end
      before.unit = next.unit
      before.seconds += next.seconds
      before.open = false
    } else found.push(next)
  }

  const parts: StepPart[] = []
  let last = 0
  for (const { start, end, seconds, open } of found) {
    if (open || !seconds || seconds > MAX_SECONDS) continue
    if (start > last) parts.push({ text: text.slice(last, start) })
    parts.push({ text: text.slice(start, end), seconds })
    last = end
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
