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
      { kind: "cookbook" },
      { kind: "categories" },
      { kind: "category", slug: "glavno-jelo" },
      { kind: "search" },
      { kind: "detail", id: "abc123" },
      { kind: "edit", id: "abc123" },
      { kind: "notFound", hash: "#/nepoznato" },
    ]
    for (const screen of screens) expect(parseHash(screenHash(screen))).toEqual(screen)
  })

  it("opens the list for an empty hash", () => {
    for (const hash of ["", "#", "#/"]) expect(parseHash(hash)).toEqual({ kind: "list" })
  })

  it("reports unknown hashes as not found", () => {
    for (const hash of ["#/nepoznato", "#/recept/", "#/recept/a/b", "#nesto"])
      expect(parseHash(hash).kind).toBe("notFound")
  })

  it("reports a badly encoded recipe or category address as not found instead of failing", () => {
    expect(parseHash("#/recept/abc%")).toEqual({ kind: "notFound", hash: "#/recept/abc%" })
    expect(parseHash("#/recept/abc%/izmena")).toEqual({ kind: "notFound", hash: "#/recept/abc%/izmena" })
    expect(parseHash("#/kategorija/abc%")).toEqual({ kind: "notFound", hash: "#/kategorija/abc%" })
  })

  it("opens a badly encoded address on first load as not found", () => {
    window.history.replaceState(null, "", "/#/recept/abc%")
    const { result } = renderHook(() => useScreen())

    expect(result.current[0]).toEqual({ kind: "notFound", hash: "#/recept/abc%" })
  })

  it("opens the list, not 'not found', for a Clerk step left in the hash after sign-in", () => {
    window.history.replaceState(null, "", "/")
    rememberRequestedScreen()

    window.history.replaceState(null, "", "/#/factor-one")
    const { result } = renderHook(() => useScreen())

    expect(result.current[0]).toEqual({ kind: "list" })
  })

  it("does not remember an unknown hash, which may be a Clerk step, for after sign-in", () => {
    window.history.replaceState(null, "", "/#/factor-two")
    rememberRequestedScreen()

    window.history.replaceState(null, "", "/#/sso-callback")
    const { result } = renderHook(() => useScreen())

    expect(result.current[0]).toEqual({ kind: "list" })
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
