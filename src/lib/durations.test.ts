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

  it("leaves a range as plain text when either end has a zero denominator", () => {
    expect(timers("Krčkati 0/0-2 sata.")).toEqual([])
    expect(timers("Krčkati 0 / 0 – 2 sata.")).toEqual([])
    expect(timers("Krčkati 1 0/0-2 sata.")).toEqual([])
    expect(timers("Krčkati 1/0-2 sata.")).toEqual([])
    expect(timers("Krčkati 1-0/0 sata.")).toEqual([])
    expect(timers("Krčkati 0/0-2 sata i 20 minuta.")).toEqual([])
    expect(timers("Krčkati sat i 0/0-20 minuta.")).toEqual([])
    expect(timers("Krčkati 1h0/0-20min.")).toEqual([])
    expect(timers("Krčkati 1/2-2 sata.")).toEqual([["1/2-2 sata", 7200]])
    expect(timers("Krčkati 2-2 sata.")).toEqual([["2-2 sata", 7200]])
  })

  it("reads a range written with any dash", () => {
    // Hyphen-minus, hyphen, non-breaking hyphen, figure dash, en dash, em dash, minus sign.
    for (const dash of ["-", "\u2010", "\u2011", "\u2012", "–", "—", "\u2212"]) {
      expect(timers(`Peći 20${dash}30 minuta`)).toEqual([[`20${dash}30 minuta`, 1800]])
      expect(timers(`Peći sat i 10${dash}20 minuta`)).toEqual([[`sat i 10${dash}20 minuta`, 4800]])
      expect(timers(`Krčkati 0/0${dash}2 sata`)).toEqual([])
      expect(timers(`Krčkati 1${dash}1/2 sata`)).toEqual([])
    }
    expect(timers("Peći 20 – 30 minuta")).toEqual([["20 – 30 minuta", 1800]])
  })

  it("takes an em dash or a minus sign between spaces for punctuation, not for a range", () => {
    expect(timers("Rernu zagrejati na 180 — 20 minuta peći")).toEqual([["20 minuta", 1200]])
    expect(timers("Peći na 180 \u2212 20 minuta")).toEqual([["20 minuta", 1200]])
  })

  it("never times the end of a range that starts with a broken fraction", () => {
    expect(timers("Krčkati 1/2/3-4 sata.")).toEqual([])
    expect(timers("Krčkati 1/2/3—4 sata.")).toEqual([])
    expect(timers("Krčkati 1 / 2 / 3 - 4 sata.")).toEqual([])
    expect(timers("Krčkati 1/2/3-4 1/2 sata.")).toEqual([])
    expect(timers("Krčkati 1/2/3-4 sata i 20 minuta.")).toEqual([])
    expect(timers("Krčkati 1/2/3-4h20min.")).toEqual([])
    expect(timers("Krčkati ½/3-4 sata.")).toEqual([])
    expect(timers("Krčkati 1½/3-4 sata.")).toEqual([])
    expect(timers("Krčkati ⅓/3-4 sata.")).toEqual([])
    expect(timers("Krčkati 1 1/2/3-4 sata.")).toEqual([])
    // The duration it continues cannot be read either.
    expect(timers("Krčkati 1 sat i 1/2/3-4 minuta.")).toEqual([])
    expect(timers("Krčkati 1 sat i 1 ⁄ 2 ⁄ 3 – 4 minuta.")).toEqual([])
    expect(timers("Krčkati 1 sat i 1∕2∕3—4 sekunde.")).toEqual([])
    expect(timers("Krčkati 1 sat i ½/3-4 minuta.")).toEqual([])
    expect(timers("Krčkati 1-2/3/4 sata.")).toEqual([])
    expect(timers("Krčkati 1 sat, pa 1/2/3-4 minuta.")).toEqual([["1 sat", 3600]])
    expect(timers("Krčkati 20/1,5 h.")).toEqual([])
    // A number in front of a fraction that can be read does not break it.
    expect(timers("Peći na 200 1 1/2 sata")).toEqual([["1 1/2 sata", 5400]])
    expect(timers("Peći na 200 — 1 1/2 sata")).toEqual([["1 1/2 sata", 5400]])
    expect(timers("Peći na 180/200 1/2 sata")).toEqual([["1/2 sata", 1800]])
    expect(timers("Peći na 180/200 ½ sata")).toEqual([["½ sata", 1800]])
    expect(timers("Peći na 180/200 1/2-1 sat")).toEqual([["1/2-1 sat", 3600]])
    expect(timers("Peći na 180/200 1/2 sata i 10 minuta")).toEqual([["1/2 sata i 10 minuta", 2400]])
    expect(timers("Krčkati 1/2/3 1/2 sata.")).toEqual([])
    expect(timers("Peći na 180-200/220 - 20 minuta")).toEqual([["200/220 - 20 minuta", 1200]])
    expect(timers("Zagrejati na 180/200/220\n- 20 minuta peći")).toEqual([["20 minuta", 1200]])
    // A slash after a word is not part of a number.
    expect(timers("Peći na 180 °C/20-30 minuta")).toEqual([["30 minuta", 1800]])
  })

  it("reads hours and minutes side by side as one duration", () => {
    expect(timers("Kuvati sat i 20 minuta.")).toEqual([["sat i 20 minuta", 4800]])
    expect(timers("SAT I 20 MINUTA")).toEqual([["SAT I 20 MINUTA", 4800]])
    expect(timers("Kuvati 1 sat i 20 minuta.")).toEqual([["1 sat i 20 minuta", 4800]])
    expect(timers("Peći sat vremena i 20 min")).toEqual([["sat vremena i 20 min", 4800]])
    expect(timers("Peći 2 h 30 min")).toEqual([["2 h 30 min", 9000]])
    expect(timers("Peći 1h20min")).toEqual([["1h20min", 4800]])
    expect(timers("Mutiti minut i 30 sekundi")).toEqual([["minut i 30 sekundi", 90]])
    expect(timers("Mutiti 2 min 15 sek.")).toEqual([["2 min 15 sek.", 135]])
    expect(timers("sat i 20 minuta i 30 sekundi")).toEqual([["sat i 20 minuta i 30 sekundi", 4830]])
    expect(timers("1h20min30sek")).toEqual([["1h20min30sek", 4830]])
    expect(timers("sat i 20min30sek")).toEqual([["sat i 20min30sek", 4830]])
  })

  it("counts ranges inside a joined duration to their upper bound", () => {
    expect(timers("Peći sat i 10-20 minuta")).toEqual([["sat i 10-20 minuta", 4800]])
    expect(timers("Peći 1-2 sata i 30 minuta")).toEqual([["1-2 sata i 30 minuta", 9000]])
    expect(timers("Peći 1h20-30min")).toEqual([["1h20-30min", 5400]])
    expect(timers("Peći 1h20min30-40sek")).toEqual([["1h20min30-40sek", 4840]])
    expect(timers("Peći 1h30-20min")).toEqual([])
    expect(timers("Peći sat do sat i 20 minuta")).toEqual([["sat i 20 minuta", 4800]])
  })

  it("reads an hour and a half in words", () => {
    expect(timers("Krčkati sat i po.")).toEqual([["sat i po", 5400]])
    expect(timers("Krčkati sat ipo")).toEqual([["sat ipo", 5400]])
    expect(timers("Krčkati 2 sata i po na tihoj vatri")).toEqual([["2 sata i po", 9000]])
    expect(timers("Peći 1 sat i po pod folijom")).toEqual([["1 sat i po", 5400]])
    expect(timers("Peći 1 sat i po – zatim ohladiti")).toEqual([["1 sat i po", 5400]])
    expect(timers("Mutiti minut i po")).toEqual([["minut i po", 90]])
  })

  it("does not take every i po for a half", () => {
    expect(timers("Kuvati 1 sat i po potrebi doliti vodu")).toEqual([["1 sat", 3600]])
    expect(timers("Peći 1 sat i po vrhu posuti sir")).toEqual([["1 sat", 3600]])
    expect(timers("Kuvati sat i po ukusu posoliti")).toEqual([])
  })

  it("keeps separate durations apart", () => {
    const hourThenMinutes = [
      ["1 sat", 3600],
      ["20 minuta", 1200],
    ]
    expect(timers("Peći 1 sat, pa 20 minuta")).toEqual(hourThenMinutes)
    expect(timers("Peći 1 sat i još 20 minuta")).toEqual(hourThenMinutes)
    expect(timers("Peći 1 sat i\n20 minuta")).toEqual(hourThenMinutes)
    expect(timers("20 minuta i 1 sat")).toEqual([...hourThenMinutes].reverse())
    expect(timers("1 sat i 20\nminuta")).toEqual([
      ["1 sat", 3600],
      ["20\nminuta", 1200],
    ])
    expect(timers("1 sat i 90 minuta")).toEqual([
      ["1 sat", 3600],
      ["90 minuta", 5400],
    ])
    expect(timers("pola sata i 10 minuta")).toEqual([
      ["pola sata", 1800],
      ["10 minuta", 600],
    ])
  })

  it("never times a part of a duration it cannot read", () => {
    expect(timers("Kuvati dva sata i 20 minuta")).toEqual([])
    expect(timers("Mutiti dva minuta i 30 sekundi")).toEqual([])
    expect(timers("1/2/3 sata i 20 minuta")).toEqual([])
    expect(timers("1/0 sata i 20 minuta")).toEqual([])
    expect(timers("1 sat i 1/0 minuta")).toEqual([])
    expect(timers("sat i 20-10 minuta")).toEqual([])
    expect(timers("24 h 1 min")).toEqual([])
    expect(timers("0/0-2 sata i 20 sekundi")).toEqual([])
    expect(timers("1 sat i 0/0-20 sekundi")).toEqual([])
    expect(timers("1 sat i 20 sekundi")).toEqual([
      ["1 sat", 3600],
      ["20 sekundi", 20],
    ])
    expect(timers("0/0 sata, pa 20 sekundi")).toEqual([["20 sekundi", 20]])
    expect(timers("dva sata i 1 sat")).toEqual([["1 sat", 3600]])
  })

  it("takes sat and minut without a number for ordinary words", () => {
    expect(timers("Pogledaj sat.")).toEqual([])
    expect(timers("Kuvati sat i dodati 20 g putera")).toEqual([])
    expect(timers("sat i 20 mineralnih voda")).toEqual([])
    expect(timers("minut i 30 sektora")).toEqual([])
    expect(timers("1h20minerala")).toEqual([])
  })

  it("leaves other numbers and words alone", () => {
    expect(timers("Zagrejati rernu na 200 °C i dodati 3 jaja.")).toEqual([])
    expect(timers("Iseći satarom 2 komada.")).toEqual([])
    expect(timers("Ostaviti 3 dana.")).toEqual([])
  })

  it("keeps the whole text in order", () => {
    for (const text of [
      "Peći 40 minuta na 200 °C.",
      "Kuvati Sat  i 20 minuta, pa dva sata i 10 min.\nJoš 1 sat i po.",
    ]) {
      expect(
        splitDurations(text)
          .map((part) => part.text)
          .join(""),
      ).toBe(text)
    }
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
