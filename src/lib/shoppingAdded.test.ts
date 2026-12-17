import { describe, expect, it } from "vitest"

import { shoppingAddedMessage } from "./shoppingAdded"

describe("shoppingAddedMessage", () => {
  it("uses the right word form for the number of ingredients", () => {
    const forms = [0, 1, 2, 4, 5, 11, 12, 21, 22, 111].map((added) => shoppingAddedMessage({ added, skipped: [] }))

    expect(forms.map((text) => text.replace("Dodato na spisak za kupovinu: ", ""))).toEqual([
      "0 sastojaka.",
      "1 sastojak.",
      "2 sastojka.",
      "4 sastojka.",
      "5 sastojaka.",
      "11 sastojaka.",
      "12 sastojaka.",
      "21 sastojak.",
      "22 sastojka.",
      "111 sastojaka.",
    ])
  })

  it("names the number of recipes for a week's menu", () => {
    const message = (recipes: number) => shoppingAddedMessage({ added: 1, recipes, skipped: [] })

    expect(message(1)).toBe("Dodato na spisak za kupovinu: 1 sastojak iz 1 recepta.")
    expect(message(3)).toBe("Dodato na spisak za kupovinu: 1 sastojak iz 3 recepta.")
    expect(message(7)).toBe("Dodato na spisak za kupovinu: 1 sastojak iz 7 recepata.")
    expect(message(12)).toBe("Dodato na spisak za kupovinu: 1 sastojak iz 12 recepata.")
  })

  it("lists what was skipped because it is in the pantry", () => {
    expect(shoppingAddedMessage({ added: 2, skipped: ["So", "Ulje"] })).toBe(
      "Dodato na spisak za kupovinu: 2 sastojka. Preskočeno jer je u ostavi: So, Ulje.",
    )
  })
})
