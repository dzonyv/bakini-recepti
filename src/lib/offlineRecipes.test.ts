import { describe, expect, it } from "vitest"

import {
  isOwnImage,
  MAX_OFFLINE_AGE_MS,
  MAX_OFFLINE_RECIPES,
  ownerChanged,
  pruneOffline,
  withOwnImages,
} from "./offlineRecipes"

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

  describe("photo addresses saved on the device", () => {
    const CONVEX = "https://posh-narwhal-212.eu-west-1.convex.cloud"
    const storage = `${CONVEX}/api/storage/0b6e8b1c-4c3a-4f1e-9a43-2a5d0b2f6c11`

    it("allows only the bundled demo photos and this app's own Convex storage", () => {
      expect(isOwnImage("demo-images/prebranac.jpg", CONVEX)).toBe(true)
      expect(isOwnImage(storage, CONVEX)).toBe(true)
      expect(isOwnImage(storage, `${CONVEX}/`)).toBe(true)

      expect(isOwnImage("https://other-deploy-123.convex.cloud/api/storage/x", CONVEX)).toBe(false)
      expect(isOwnImage(`${CONVEX}.tracker.example.com/api/storage/x`, CONVEX)).toBe(false)
      expect(isOwnImage(`${CONVEX}/api/query`, CONVEX)).toBe(false)
      expect(isOwnImage("https://tracker.example.com/pixel.jpg", CONVEX)).toBe(false)
      expect(isOwnImage("demo-images/../x.jpg", CONVEX)).toBe(false)
      expect(isOwnImage(storage, undefined)).toBe(false)
    })

    it("drops other addresses from a saved recipe and keeps the rest", () => {
      const saved = {
        id: "r1",
        title: "Sarma",
        imageUrl: "https://other-123.convex.cloud/api/storage/x",
        externalImageUrl: "https://tracker.example.com/p.jpg",
      }

      expect(withOwnImages(saved, CONVEX)).toEqual({ id: "r1", title: "Sarma", imageUrl: null, externalImageUrl: null })

      const own = { id: "r2", imageUrl: storage, externalImageUrl: null }
      expect(withOwnImages(own, CONVEX)).toBe(own)
      const demo = { id: "r3", imageUrl: "demo-images/prebranac.jpg", externalImageUrl: "demo-images/prebranac.jpg" }
      expect(withOwnImages(demo, CONVEX)).toBe(demo)
    })
  })
})
