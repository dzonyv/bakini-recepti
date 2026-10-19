import { describe, expect, it, vi } from "vitest"

import { MAX_IMAGE_BYTES, prepareImage } from "./prepareImage"
import { shrinkImage } from "./shrinkImage"

vi.mock("./shrinkImage", () => ({ shrinkImage: vi.fn() }))

function photo(type: string, size: number) {
  const file = new File(["x"], "foto", { type })
  Object.defineProperty(file, "size", { value: size })
  return file
}

describe("prepareImage", () => {
  it("re-encodes every accepted photo, also small ones, to drop metadata", async () => {
    const clean = photo("image/jpeg", 100)
    vi.mocked(shrinkImage).mockResolvedValueOnce(clean)
    const original = photo("image/png", 100)

    expect(await prepareImage(original)).toBe(clean)
    expect(shrinkImage).toHaveBeenCalledWith(original, MAX_IMAGE_BYTES)
  })

  it("rejects other file types without touching them", async () => {
    vi.mocked(shrinkImage).mockClear()

    expect(await prepareImage(photo("image/heic", 100))).toMatch(/JPEG, PNG ili WebP/)
    expect(shrinkImage).not.toHaveBeenCalled()
  })

  it("sends small originals when the browser cannot re-encode, but never large ones", async () => {
    vi.mocked(shrinkImage).mockRejectedValue(new Error("no canvas"))
    const small = photo("image/jpeg", 1000)

    expect(await prepareImage(small)).toBe(small)
    expect(await prepareImage(photo("image/jpeg", MAX_IMAGE_BYTES + 1))).toMatch(/prevelika/)
  })

  it("applies a smaller limit when one is given, as for a photo the AI reads", async () => {
    vi.mocked(shrinkImage).mockRejectedValue(new Error("no canvas"))

    expect(await prepareImage(photo("image/jpeg", 3_000_001), 3_000_000)).toBe(
      "Fotografija je prevelika. Izaberite fotografiju do 3 MB.",
    )
    expect(await prepareImage(photo("image/jpeg", MAX_IMAGE_BYTES + 1))).toBe(
      "Fotografija je prevelika. Izaberite fotografiju do 5 MB.",
    )
  })
})
