import { ConvexError } from "convex/values"
import { afterEach, describe, expect, it, vi } from "vitest"

import type { Id } from "../../convex/_generated/dataModel"
import { convexErrorMessage } from "./errors"
import { convexSiteUrl, uploadRecipeImage } from "./uploadRecipeImage"

const recipeId = "r1" as Id<"recipes">

describe("photo upload", () => {
  afterEach(() => vi.unstubAllGlobals())

  it("finds the HTTP action address beside the deployment", () => {
    expect(convexSiteUrl("https://happy-otter-123.convex.cloud")).toBe("https://happy-otter-123.convex.site")
    expect(convexSiteUrl("http://127.0.0.1:3210")).toBe("http://127.0.0.1:3211")
    expect(convexSiteUrl("https://happy-otter-123.convex.cloud", "https://slike.example.test/")).toBe(
      "https://slike.example.test",
    )
  })

  it("turns the server's refusal into its Serbian message", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() =>
        Promise.resolve(
          new Response(JSON.stringify({ code: "UPLOAD_LIMIT", message: "Pokušajte kasnije." }), { status: 429 }),
        ),
      ),
    )

    const error = await uploadRecipeImage(new File(["x"], "a.jpg", { type: "image/jpeg" }), recipeId, "t", "https://s")
      .then(() => null)
      .catch((caught: unknown) => caught)

    expect(error).toBeInstanceOf(ConvexError)
    expect(convexErrorMessage(error)).toBe("Pokušajte kasnije.")
  })

  it("reports a failed request without a message as a plain error, and sends no token when there is none", async () => {
    const fetchMock = vi.fn((_url: string, _init?: RequestInit) => Promise.resolve(new Response("", { status: 502 })))
    vi.stubGlobal("fetch", fetchMock)

    await expect(
      uploadRecipeImage(new File(["x"], "a.png", { type: "image/png" }), recipeId, null, "https://s"),
    ).rejects.toThrow("Upload failed: 502")
    expect(fetchMock.mock.calls[0][1]?.headers).toEqual({ "Content-Type": "image/png" })
  })
})
