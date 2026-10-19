import { describe, expect, it } from "vitest"

import changelog from "../../CHANGELOG.md?raw"
import packageJson from "../../package.json"
import { WHATS_NEW } from "./whatsNew"

const order = (version: string) => version.split(".").map(Number)

function compare(a: string, b: string) {
  const [x, y] = [order(a), order(b)]
  return x[0] - y[0] || x[1] - y[1] || x[2] - y[2]
}

describe("what's new entries", () => {
  it("belong to released versions, newest first and none newer than package.json", () => {
    const versions = WHATS_NEW.map((release) => release.version)

    expect(versions.every((version) => /^\d+\.\d+\.\d+$/.test(version))).toBe(true)
    expect([...versions].sort(compare).reverse()).toEqual(versions)
    expect(new Set(versions).size).toBe(versions.length)
    expect(compare(versions[0], packageJson.version)).toBeLessThanOrEqual(0)
    for (const version of versions) expect(changelog).toContain(`## [${version}] - `)
  })

  it("have something to show in every release", () => {
    for (const release of WHATS_NEW) expect(release.items.length).toBeGreaterThan(0)
  })
})
