import { describe, expect, it } from "vitest"

import { formatClock, formatMinutes, splitDurations } from "./durations"

const timers = (text: string) =>
  splitDurations(text)
    .filter((part) => part.seconds)
    .map((part) => [part.text, part.seconds])

describe("splitDurations", () => {
  it("finds minutes, hours and seconds in Serbian", () => {
    expect(timers("Peći 40 minuta, pa ostaviti 10 min.")).toEqual([
      ["40 minuta", 2400],
      ["10 min.", 600],
    ])
    expect(timers("Kuvati 2 sata na tihoj vatri.")).toEqual([["2 sata", 7200]])
    expect(timers("Mutiti 30 sekundi.")).toEqual([["30 sekundi", 30]])
    expect(timers("Krčkati 1,5 sat.")).toEqual([["1,5 sat", 5400]])
  })

  it("counts a range to its upper bound", () => {
    expect(timers("Peći 20-25 minuta.")).toEqual([["20-25 minuta", 1500]])
  })

  it("understands spoken durations", () => {
    expect(timers("Peći sat vremena, pa još pola sata sa folijom.")).toEqual([
      ["sat vremena", 3600],
      ["pola sata", 1800],
    ])
  })

  it("reads fractions and mixed numbers as one duration", () => {
    expect(timers("Ostaviti 1/2 sata da odstoji.")).toEqual([["1/2 sata", 1800]])
    expect(timers("Krčkati 1 1/2 sat.")).toEqual([["1 1/2 sat", 5400]])
    expect(timers("Peći ½ sata, pa još 1½ sat.")).toEqual([
      ["½ sata", 1800],
      ["1½ sat", 5400],
    ])
    expect(timers("Mutiti 3/4 minuta.")).toEqual([["3/4 minuta", 45]])
  })

  it("never turns the denominator of a fraction into a timer", () => {
    expect(timers("Dodati 1/2 šolje mleka.")).toEqual([])
    expect(timers("Pomešati 1/2 sat")).toEqual([["1/2 sat", 1800]])
    expect(timers("Krčkati 1/0 sata.")).toEqual([])
  })

  it("reads fractions written with spaces or another slash", () => {
    expect(timers("Ostaviti 1 / 2 sata.")).toEqual([["1 / 2 sata", 1800]])
    expect(timers("Ostaviti 1/ 2 sata.")).toEqual([["1/ 2 sata", 1800]])
    expect(timers("Ostaviti 1 /2 sata.")).toEqual([["1 /2 sata", 1800]])
    expect(timers("Ostaviti 1⁄2 sata.")).toEqual([["1⁄2 sata", 1800]])
    expect(timers("Ostaviti 1∕2 sata.")).toEqual([["1∕2 sata", 1800]])
    expect(timers("Krčkati 1 1 / 2 sata.")).toEqual([["1 1 / 2 sata", 5400]])
    expect(timers("Krčkati 1 1⁄2 sat.")).toEqual([["1 1⁄2 sat", 5400]])
  })

  it("leaves fractions it cannot read as plain text", () => {
    // Superscript and subscript digits, a fraction split over two lines, a falling range.
    expect(timers("Ostaviti ¹⁄₂ sata.")).toEqual([])
    expect(timers("Ostaviti 1⁄₂ sata.")).toEqual([])
    expect(timers("Ostaviti 1 /\n2 sata.")).toEqual([])
    expect(timers("Ostaviti 1/2/3 sata.")).toEqual([])
    expect(timers("Krčkati 1-1/2 sata.")).toEqual([])
  })

  it("leaves other numbers and words alone", () => {
    expect(timers("Zagrejati rernu na 200 °C i dodati 3 jaja.")).toEqual([])
    expect(timers("Iseći satarom 2 komada.")).toEqual([])
    expect(timers("Ostaviti 3 dana.")).toEqual([])
  })

  it("keeps the whole text in order", () => {
    const text = "Peći 40 minuta na 200 °C."
    expect(
      splitDurations(text)
        .map((part) => part.text)
        .join(""),
    ).toBe(text)
  })

  it("ignores durations longer than a day", () => {
    expect(timers("Marinirati 48 sati.")).toEqual([])
  })
})

describe("formatClock", () => {
  it("shows minutes and seconds, and hours when needed", () => {
    expect(formatClock(300)).toBe("05:00")
    expect(formatClock(59.2)).toBe("01:00")
    expect(formatClock(3900)).toBe("1:05:00")
    expect(formatClock(-3)).toBe("00:00")
  })
})

describe("formatMinutes", () => {
  it("writes long times in hours and minutes", () => {
    expect(formatMinutes(45)).toBe("45 min")
    expect(formatMinutes(60)).toBe("1 h")
    expect(formatMinutes(150)).toBe("2 h 30 min")
    expect(formatMinutes(360)).toBe("6 h")
    expect(formatMinutes(0)).toBe("0 min")
  })
})
