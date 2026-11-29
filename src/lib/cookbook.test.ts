import { describe, expect, it } from "vitest"

import {
  arrangeCookbook,
  coverDate,
  defaultCookbookTitle,
  MAX_COOKBOOK_RECIPES,
  readCookbookSettings,
  recipeCountLabel,
  saveCookbookSettings,
} from "./cookbook"

const recipe = (id: string, title: string, category: string | null, displayOrder = 0) => ({
  id,
  title,
  category: category === null ? null : { name: category, displayOrder },
})

describe("family cookbook", () => {
  it("orders chapters by category and recipes by title, numbered in print order", () => {
    const chapters = arrangeCookbook([
      recipe("a", "Pita sa jabukama", "Deserti", 5),
      recipe("b", "Punjene paprike", "Glavno jelo", 2),
      recipe("c", "Čorba od povrća", "Supe i čorbe", 3),
      recipe("d", "Bez kategorije", null),
      recipe("e", "Prebranac", "Glavno jelo", 2),
      recipe("f", "Đuveč", "Glavno jelo", 2),
    ])

    expect(chapters.map((chapter) => chapter.name)).toEqual(["Glavno jelo", "Supe i čorbe", "Deserti", "Ostalo"])
    // Serbian alphabet: Đ comes after D and before E, so "Đuveč" precedes "Prebranac".
    expect(chapters[0].recipes.map(({ number, recipe }) => `${number}. ${recipe.title}`)).toEqual([
      "1. Đuveč",
      "2. Prebranac",
      "3. Punjene paprike",
    ])
    expect(chapters.flatMap((chapter) => chapter.recipes.map(({ number }) => number))).toEqual([1, 2, 3, 4, 5, 6])
  })

  it("returns no chapters for no recipes", () => {
    expect(arrangeCookbook([])).toEqual([])
  })

  it("counts recipes in Serbian", () => {
    expect([1, 2, 4, 5, 11, 12, 21, 22, 25, 60].map(recipeCountLabel)).toEqual([
      "1 recept",
      "2 recepta",
      "4 recepta",
      "5 recepata",
      "11 recepata",
      "12 recepata",
      "21 recept",
      "22 recepta",
      "25 recepata",
      "60 recepata",
    ])
  })

  it("suggests a title from the member's surname", () => {
    expect(defaultCookbookTitle("Ime Prezime")).toBe("Kuvar porodice Prezime")
    expect(defaultCookbookTitle("  Ime   Drugo Prezime ")).toBe("Kuvar porodice Prezime")
    expect(defaultCookbookTitle("Baka")).toBe("Porodični kuvar")
  })

  it("writes the month on the cover", () => {
    expect(coverDate(new Date(2026, 11, 24))).toBe("decembar 2026.")
    expect(coverDate(new Date(2027, 0, 1))).toBe("januar 2027.")
  })

  it("remembers the choice for the tab and ignores anything broken", () => {
    expect(readCookbookSettings()).toEqual({ ids: [], dedication: "", photos: true })

    saveCookbookSettings({ ids: ["r1", "r2"], title: "Naš kuvar", dedication: "Za unuke", photos: false })
    expect(readCookbookSettings()).toEqual({
      ids: ["r1", "r2"],
      title: "Naš kuvar",
      dedication: "Za unuke",
      photos: false,
    })

    sessionStorage.setItem(
      "bakini-recepti:cookbook",
      JSON.stringify({ ids: [...Array.from({ length: 70 }, (_, index) => `r${index}`), 5] }),
    )
    expect(readCookbookSettings().ids).toHaveLength(MAX_COOKBOOK_RECIPES)

    sessionStorage.setItem("bakini-recepti:cookbook", "{nije json")
    expect(readCookbookSettings().ids).toEqual([])
  })
})
