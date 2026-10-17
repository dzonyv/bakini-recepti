/** The most servings a recipe, the serving picker and the shopping list work with. */
export const MAX_SERVINGS = 99

/**
 * True when a quantity has at most three decimals. Compares the decimal text, since
 * `1.001 * 1000` is not exactly 1001 in floating point.
 */
export function hasAtMostThreeDecimals(value: number) {
  return Number(value.toFixed(3)) === value
}

/** Rounds to three decimals, the precision of every stored quantity ("0,125 kg"). */
export function roundQuantity(value: number) {
  return Number(value.toFixed(3))
}

/**
 * Quantity for a different number of servings, rounded the way people measure: whole numbers
 * from 100 up, one decimal from 10 up, two from 1 up and three below that ("0,125 kg"). An
 * amount never rounds down to zero: the smallest result is 0,001.
 */
export function scaleQuantity(quantity: number, servings: number, target: number) {
  if (servings <= 0 || target === servings) return quantity
  const value = (quantity * target) / servings
  const digits = value >= 100 ? 0 : value >= 10 ? 1 : value >= 1 ? 2 : 3
  return Math.max(Number(value.toFixed(digits)), 0.001)
}
