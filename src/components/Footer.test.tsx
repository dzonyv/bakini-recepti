import { render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

// The release is read when the module loads, so each test imports a fresh copy.
async function renderFooter() {
  vi.resetModules()
  const { default: Footer } = await import("./Footer")
  render(<Footer />)
}

describe("footer", () => {
  afterEach(() => vi.unstubAllEnvs())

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

  it("leaves the version out when the build does not provide one", async () => {
    vi.stubEnv("VITE_APP_RELEASE", "")

    await renderFooter()

    expect(screen.getByRole("contentinfo")).toHaveTextContent(/^© \d{4} BakiniRecepti · Razvio Nikola Vlačić/)
    expect(screen.getByRole("contentinfo")).not.toHaveTextContent("· v")
  })
})
