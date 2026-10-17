export { MAX_SERVINGS, scaleQuantity } from "../../convex/lib/quantity"

export const MIN_SERVINGS = 1

/** "1 porcija", "2 porcije", "5 porcija", "22 porcije". */
export function servingsLabel(count: number) {
  const ones = count % 10
  const tens = count % 100
  return ones >= 2 && ones <= 4 && (tens < 12 || tens > 14) ? "porcije" : "porcija"
}
