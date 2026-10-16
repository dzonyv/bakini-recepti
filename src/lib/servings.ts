export const MIN_SERVINGS = 1

export const MAX_SERVINGS = 99

/** "1 porcija", "2 porcije", "5 porcija", "22 porcije". */
export function servingsLabel(count: number) {
  const ones = count % 10
  const tens = count % 100
  return ones >= 2 && ones <= 4 && (tens < 12 || tens > 14) ? "porcije" : "porcija"
}

/**
 * Quantity for a different number of servings, rounded the way people measure: whole grams
 * from 100 up, one decimal from 10 up, two below that ("0,75 kg").
 */
export function scaleQuantity(quantity: number, servings: number, target: number) {
  if (servings <= 0 || target === servings) return quantity
  const value = (quantity * target) / servings
  const digits = value >= 100 ? 0 : value >= 10 ? 1 : 2
  return Number(value.toFixed(digits))
}
