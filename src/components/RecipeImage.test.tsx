import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import RecipeImage from "./RecipeImage"

describe("RecipeImage", () => {
  it("shows the image and falls back to the leaf when it cannot load", () => {
    const { container } = render(
      <RecipeImage
        imageUrl="https://example.test/pita.jpg"
        alt="Pita"
        className="card-image"
      />,
    )

    const image = container.querySelector("img")!
    expect(image).toHaveAttribute("src", "https://example.test/pita.jpg")

    fireEvent.error(image)

    expect(screen.getByRole("img", { name: "Pita" })).toHaveClass(
      "image-fallback",
    )
  })

  it("uses the fallback when a recipe has no image", () => {
    render(<RecipeImage imageUrl={null} alt="Pita" className="card-image" />)

    expect(screen.getByRole("img", { name: "Pita" })).toHaveClass(
      "image-fallback",
    )
  })
})
