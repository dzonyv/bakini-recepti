import { render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import ErrorBoundary from "./ErrorBoundary"

function Broken(): never {
  throw new Error("unexpected response shape")
}

describe("ErrorBoundary", () => {
  it("shows a recovery message instead of a blank page", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined)

    render(
      <ErrorBoundary>
        <Broken />
      </ErrorBoundary>,
    )

    expect(screen.getByRole("alert")).toHaveTextContent("neočekivane greške")

    expect(
      screen.getByRole("button", { name: "Osveži stranicu" }),
    ).toBeInTheDocument()
  })
})
