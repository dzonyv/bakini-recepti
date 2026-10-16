import { describe, expect, it } from "vitest"

import { renderHook } from "@testing-library/react"

import { parseHash, rememberRequestedScreen, screenHash, useScreen, type Screen } from "./route"

describe("route", () => {
  it("round-trips every screen through the URL hash", () => {
    const screens: Screen[] = [
      { kind: "list" },
      { kind: "favorites" },
      { kind: "new" },
      { kind: "admin" },
      { kind: "pantry" },
      { kind: "shopping" },
      { kind: "menu" },
      { kind: "account" },
      { kind: "help" },
      { kind: "detail", id: "abc123" },
      { kind: "edit", id: "abc123" },
    ]
    for (const screen of screens) expect(parseHash(screenHash(screen))).toEqual(screen)
  })

  it("falls back to the list for empty, unknown and Clerk sign-in hashes", () => {
    for (const hash of ["", "#", "#/", "#/nepoznato", "#/factor-one", "#/recept/"])
      expect(parseHash(hash)).toEqual({ kind: "list" })
  })

  it("clears the hash for sign-in and reopens the requested screen afterwards", () => {
    window.history.replaceState(null, "", "/#/recept/abc")

    rememberRequestedScreen()
    expect(window.location.hash).toBe("")

    // Clerk may leave its own step in the hash; the remembered screen wins once.
    window.history.replaceState(null, "", "/#/factor-one")
    const { result } = renderHook(() => useScreen())

    expect(result.current[0]).toEqual({ kind: "detail", id: "abc" })
    expect(window.location.hash).toBe("#/recept/abc")
  })
})
