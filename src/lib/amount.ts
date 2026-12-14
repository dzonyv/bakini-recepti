import { roundQuantity } from "../../convex/lib/quantity"

export type Amount = {
  quantity: number | null

  unit: string | null

  note: string | null
}

const MAX_UNIT = 32

const MAX_NOTE = 255

// Fraction signs a phone keyboard or a pasted recipe may contain, written out as "n/d".
const FRACTION_SIGNS: Record<string, string> = {
  "½": "1/2",
  "⅓": "1/3",
  "⅔": "2/3",
  "¼": "1/4",
  "¾": "3/4",
  "⅛": "1/8",
}

/**
 * Reads an amount typed or spoken as one line: "500 g", "0,5 l", "1/2 kašike", "1 1/2 kašike",
 * "½ šolje", "2". Text without
 * a leading number ("po ukusu") becomes a note. Returns an error message for an amount the
 * server would reject.
 */
export function parseAmount(text: string): Amount | string {
  const value = text
    .replace(/[½⅓⅔¼¾⅛]/g, (sign) => ` ${FRACTION_SIGNS[sign]} `)
    .trim()
    .replace(/\s+/g, " ")
  if (!value) return { quantity: null, unit: null, note: null }

  // A whole number and a fraction ("1 1/2 kašike") is checked first, so the fraction does not
  // end up in the unit.
  const mixed = /^(\d+) (\d+)\s*\/\s*(\d+)\s*(.*)$/.exec(value)
  const fraction = /^(\d+)\s*\/\s*(\d+)\s*(.*)$/.exec(value)
  const decimal = /^(\d+(?:[.,]\d+)?)\s*(.*)$/.exec(value)

  let quantity: number
  let rest: string
  if (mixed || fraction) {
    const [whole, above, below, unit] = mixed
      ? [Number(mixed[1]), Number(mixed[2]), Number(mixed[3]), mixed[4]]
      : [0, Number(fraction![1]), Number(fraction![2]), fraction![3]]
    if (below === 0) return "Količina nije ispravna. Upišite na primer „1/2 kašike”."
    quantity = roundQuantity(whole + above / below)
    rest = unit
  } else if (decimal) {
    quantity = Number(decimal[1].replace(",", "."))
    rest = decimal[2]
    if (!/^\d+([.,]\d{1,3})?$/.test(decimal[1]))
      return "Količina može imati najviše tri decimale, na primer „0,125 kg”."
  } else {
    if (value.length > MAX_NOTE) return `Količina može imati najviše ${MAX_NOTE} karaktera.`
    return { quantity: null, unit: null, note: value }
  }

  if (!(quantity > 0)) return "Količina mora biti veća od nule."
  if (rest.length > MAX_UNIT) return `Jedinica može imati najviše ${MAX_UNIT} karaktera, na primer „g” ili „kašika”.`
  return { quantity, unit: rest || null, note: null }
}

/** The line shown for a stored amount: 0.5 and "kg" become "0,5 kg". */
export function formatAmount(quantity: number | null, unit: string | null) {
  return [quantity === null ? "" : String(quantity).replace(".", ","), unit ?? ""].filter(Boolean).join(" ")
}
