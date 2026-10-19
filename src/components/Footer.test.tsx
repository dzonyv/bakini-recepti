import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import Footer from "./Footer"

async function renderFooter(onVersion?: () => void) {
  render(<Footer onVersion={onVersion} />)
}

describe("footer", () => {
  it("names the author with a link to GitHub that opens in a new tab", async () => {
    vi.stubEnv("VITE_APP_RELEASE", "1.0.0")

    await renderFooter()

    const link = screen.getByRole("link", { name: "Nikola Vlačić (otvara se u novoj kartici)" })
    expect(link).toHaveAttribute("href", "https://github.com/dzonyv")
    expect(link).toHaveAttribute("target", "_blank")
    expect(link).toHaveAttribute("rel", "noopener noreferrer")
    expect(screen.getByRole("contentinfo")).toHaveTextContent(
      `© ${new Date().getFullYear()} BakiniRecepti · v1.0.0 · Razvio Nikola Vlačić`,
    )
  })

  it("opens what is new from the version when the app offers it", async () => {
    vi.stubEnv("VITE_APP_RELEASE", "1.1.0")
    const onVersion = vi.fn()

    await renderFooter(onVersion)
    await userEvent.click(screen.getByRole("button", { name: "v1.1.0, šta je novo" }))

    expect(onVersion).toHaveBeenCalledOnce()
  })

  it("shows the version as plain text where nothing opens it", async () => {
    vi.stubEnv("VITE_APP_RELEASE", "1.1.0")

    await renderFooter()

    expect(screen.queryByRole("button")).not.toBeInTheDocument()
    expect(screen.getByRole("contentinfo")).toHaveTextContent("BakiniRecepti · v1.1.0 · Razvio")
  })

  it("leaves the version out when the build does not provide one", async () => {
    vi.stubEnv("VITE_APP_RELEASE", "")

    await renderFooter()

    expect(screen.getByRole("contentinfo")).toHaveTextContent(/^© \d{4} BakiniRecepti · Razvio Nikola Vlačić/)
    expect(screen.getByRole("contentinfo")).not.toHaveTextContent("· v")
  })
})
