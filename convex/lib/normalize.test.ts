import { describe, expect, it } from "vitest"

import { normalize, searchKey } from "./normalize"

describe("normalize", () => {
  it("ignores case, diacritics and extra spaces, spelling đ as dj", () => {
    expect(normalize("  Đuveč  sa   ČORBOM ")).toBe("djuvec sa corbom")
    expect(normalize("Šećer, žito")).toBe("secer, zito")
  })
})

describe("searchKey", () => {
  it("also ignores punctuation", () => {
    expect(searchKey("Baka Živka, Čačak")).toBe("baka zivka cacak")
    expect(searchKey(" Pita (slana) – „brza” ")).toBe("pita slana brza")
    expect(searchKey("Torta 1/2")).toBe("torta 1 2")
  })

  it("keeps symbols, and never turns a search into an empty one", () => {
    expect(searchKey("Limunada 🍋, hladna")).toBe("limunada 🍋 hladna")
    expect(searchKey("🍋")).toBe("🍋")
    expect(searchKey(" , ")).toBe(",")
    expect(searchKey("  ")).toBe("")
  })
})
