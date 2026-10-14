import { act, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import AppSkeleton, { LOADING_DELAY_MS, RecipeGridSkeleton } from "./LoadingSkeleton"

describe("loading skeletons", () => {
  beforeEach(() => vi.useFakeTimers())

  afterEach(() => vi.useRealTimers())

  it("stay invisible during a fast load and fade in when loading takes longer", () => {
    const { container } = render(<AppSkeleton />)

    // Screen readers learn about the load immediately; sighted users see nothing yet.
    expect(screen.getByRole("status")).toHaveTextContent("Učitavanje aplikacije")
    expect(container.querySelector(".skeleton-hidden")).not.toBeNull()

    act(() => vi.advanceTimersByTime(LOADING_DELAY_MS))

    expect(container.querySelector(".skeleton-fade")).not.toBeNull()
    expect(container.querySelector(".skeleton-hidden")).toBeNull()
  })

  it("show placeholder recipe cards for the list", () => {
    const { container } = render(<RecipeGridSkeleton cards={3} />)

    expect(screen.getByRole("status")).toHaveTextContent("Učitavanje recepata")
    expect(container.querySelectorAll(".skeleton-card")).toHaveLength(3)
  })
})
