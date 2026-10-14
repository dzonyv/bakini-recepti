import { render, screen, waitFor } from "@testing-library/react"

import { afterEach, describe, expect, it, vi } from "vitest"

import { api } from "../api/client"

import RecipeImage from "./RecipeImage"

describe("RecipeImage", () => {
  afterEach(() => vi.restoreAllMocks())

  it("never puts a protected URL in img src and shows the authenticated blob", async () => {
    vi.spyOn(api, "imageBlob").mockResolvedValue(
      new Blob(["png"], { type: "image/png" }),
    )

    const createObjectURL = vi.fn(() => "blob:recipe-7")

    const revokeObjectURL = vi.fn()

    // jsdom has no object URLs; this file is the only consumer of the stubs.

    Object.assign(URL, { createObjectURL, revokeObjectURL })

    const { container } = render(
      <RecipeImage
        imageUrl="/api/v1/recipes/7/image"
        alt="Pita"
        className="card-image"
      />,
    )

    expect(container.querySelector("img")).toBeNull()

    expect(screen.getByRole("img", { name: "Pita" })).toHaveClass(
      "image-fallback",
    )

    await waitFor(() =>
      expect(container.querySelector("img")?.getAttribute("src")).toBe(
        "blob:recipe-7",
      ),
    )

    expect(api.imageBlob).toHaveBeenCalledWith("/api/v1/recipes/7/image")
  })
})
