import { describe, expect, it } from "vitest"

import { formatAmount, parseAmount } from "./amount"

describe("amount", () => {
  it("splits a number and a unit", () => {
    expect(parseAmount("500 g")).toEqual({ quantity: 500, unit: "g", note: null })
    expect(parseAmount("0,5 l")).toEqual({ quantity: 0.5, unit: "l", note: null })
    expect(parseAmount("2")).toEqual({ quantity: 2, unit: null, note: null })
    expect(parseAmount("  3   kašike ")).toEqual({ quantity: 3, unit: "kašike", note: null })
  })

  it("reads fractions", () => {
    expect(parseAmount("1/2 kašike")).toEqual({ quantity: 0.5, unit: "kašike", note: null })
    expect(parseAmount("1/3")).toEqual({ quantity: 0.333, unit: null, note: null })
  })

  it("reads a whole number with a fraction", () => {
    expect(parseAmount("1 1/2 kašike")).toEqual({ quantity: 1.5, unit: "kašike", note: null })
    expect(parseAmount("2 3/4")).toEqual({ quantity: 2.75, unit: null, note: null })
    expect(parseAmount("1 1/0 kašike")).toEqual(expect.stringContaining("nije ispravna"))
  })

  it("reads the ½ sign alone and after a whole number", () => {
    expect(parseAmount("½ kašike")).toEqual({ quantity: 0.5, unit: "kašike", note: null })
    expect(parseAmount("1½ šolje")).toEqual({ quantity: 1.5, unit: "šolje", note: null })
    expect(parseAmount("1 ¼ kg")).toEqual({ quantity: 1.25, unit: "kg", note: null })
  })

  it("keeps a number followed by a plain unit apart from a fraction", () => {
    expect(parseAmount("2 kašike")).toEqual({ quantity: 2, unit: "kašike", note: null })
    expect(parseAmount("1 / 2")).toEqual({ quantity: 0.5, unit: null, note: null })
  })

  it("keeps text without a number as a note and allows an empty amount", () => {
    expect(parseAmount("po ukusu")).toEqual({ quantity: null, unit: null, note: "po ukusu" })
    expect(parseAmount("   ")).toEqual({ quantity: null, unit: null, note: null })
  })

  it("rejects amounts the server would refuse", () => {
    expect(parseAmount("0 g")).toEqual(expect.stringContaining("veća od nule"))
    expect(parseAmount("1/0")).toEqual(expect.stringContaining("nije ispravna"))
    expect(parseAmount("0,1234 kg")).toEqual(expect.stringContaining("tri decimale"))
    expect(parseAmount("1 " + "x".repeat(33))).toEqual(expect.stringContaining("Jedinica"))
  })

  it("formats a stored amount with a decimal comma", () => {
    expect(formatAmount(0.5, "kg")).toBe("0,5 kg")
    expect(formatAmount(null, "prstohvat")).toBe("prstohvat")
    expect(formatAmount(null, null)).toBe("")
  })
})
