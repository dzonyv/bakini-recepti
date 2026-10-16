import { describe, expect, it } from "vitest"

import { scaleQuantity, servingsLabel } from "./servings"

describe("scaleQuantity", () => {
  it("keeps the amount for the recipe's own servings", () => {
    expect(scaleQuantity(0.5, 4, 4)).toBe(0.5)
  })

  it("rounds like people measure", () => {
    expect(scaleQuantity(500, 6, 4)).toBe(333)
    expect(scaleQuantity(20, 6, 4)).toBe(13.3)
    expect(scaleQuantity(0.5, 4, 6)).toBe(0.75)
    expect(scaleQuantity(1, 3, 1)).toBe(0.33)
  })

  it("leaves the amount alone for a recipe without servings", () => {
    expect(scaleQuantity(2, 0, 4)).toBe(2)
  })
})

describe("servingsLabel", () => {
  it.each([
    [1, "porcija"],
    [2, "porcije"],
    [4, "porcije"],
    [5, "porcija"],
    [11, "porcija"],
    [12, "porcija"],
    [21, "porcija"],
    [22, "porcije"],
  ])("%i %s", (count, label) => {
    expect(servingsLabel(count)).toBe(label)
  })
})
