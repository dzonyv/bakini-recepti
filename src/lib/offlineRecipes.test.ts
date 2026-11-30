import { describe, expect, it } from "vitest"

import { MAX_OFFLINE_AGE_MS, MAX_OFFLINE_RECIPES, ownerChanged, pruneOffline } from "./offlineRecipes"

const DAY = 24 * 60 * 60 * 1000

const entry = (id: string, savedAt: number) => ({ id, savedAt, recipe: { id } })

describe("offline recipes", () => {
  it("keeps the most recently opened recipes first", () => {
    const { keep, drop } = pruneOffline([entry("a", 1), entry("b", 3), entry("c", 2)], 4)

    expect(keep.map((item) => item.id)).toEqual(["b", "c", "a"])
    expect(drop).toEqual([])
  })

  it("drops the oldest beyond the limit", () => {
    const entries = Array.from({ length: MAX_OFFLINE_RECIPES + 2 }, (_, index) => entry(`r${index}`, index))

    const { keep, drop } = pruneOffline(entries, MAX_OFFLINE_RECIPES + 2)

    expect(keep).toHaveLength(MAX_OFFLINE_RECIPES)
    expect(drop).toEqual(["r1", "r0"])
  })

  it("drops recipes not opened for more than 30 days", () => {
    const now = 100 * DAY

    const { keep, drop } = pruneOffline([entry("fresh", now - MAX_OFFLINE_AGE_MS), entry("old", now - 31 * DAY)], now)

    expect(keep.map((item) => item.id)).toEqual(["fresh"])
    expect(drop).toEqual(["old"])
  })

  it("treats only a different stored account as a change of owner", () => {
    expect(ownerChanged(undefined, "u1")).toBe(false)
    expect(ownerChanged("u1", "u1")).toBe(false)
    expect(ownerChanged("u1", "u2")).toBe(true)
  })
})
