import { describe, expect, it } from "vitest"

import { parseHash } from "./route"
import { newShareToken, parseShareLink, shareUrl } from "./shareLink"

describe("share link", () => {
  it("makes a different unguessable token each time, in the form the server accepts", () => {
    const tokens = Array.from({ length: 200 }, newShareToken)

    for (const token of tokens) expect(token).toMatch(/^[A-Za-z0-9_-]{22}$/)
    expect(new Set(tokens).size).toBe(200)
  })

  it("reads back the link it makes, without other parts of the address", () => {
    window.history.replaceState(null, "", "/?pristup#/recept/r1")
    const link = { recipeId: "r1", token: newShareToken() }
    const url = new URL(shareUrl(link))

    expect(url.search).toBe("")
    expect(parseShareLink(url.hash)).toEqual(link)
    // In the app the same address is the recipe itself.
    expect(parseHash(url.hash)).toEqual({ kind: "detail", id: "r1" })
  })

  it("accepts a link cut off in a message and ignores other addresses", () => {
    expect(parseShareLink("#/deljeno/r1")).toEqual({ recipeId: "r1", token: "" })
    expect(parseShareLink("#/deljeno/r1/")).toEqual({ recipeId: "r1", token: "" })
    for (const hash of ["", "#/", "#/recept/r1", "#/deljeno", "#/deljeno/", "#/deljeno/r1/a/b", "#/deljeno/a%/b"])
      expect(parseShareLink(hash)).toBeUndefined()
  })
})
