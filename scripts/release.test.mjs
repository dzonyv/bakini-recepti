import { describe, expect, it } from "vitest"

import { cutChangelog, hasWhatsNew, localDay, nextVersion, setPackageVersion } from "./release.mjs"

describe("release script", () => {
  it("raises the requested part and resets the smaller ones", () => {
    expect(nextVersion("1.2.3", "patch")).toBe("1.2.4")
    expect(nextVersion("1.2.3", "minor")).toBe("1.3.0")
    expect(nextVersion("1.2.3", "major")).toBe("2.0.0")
  })

  it("rejects an unknown part or a malformed version", () => {
    expect(() => nextVersion("1.2.3", "mini")).toThrow("patch, minor ili major")
    expect(() => nextVersion("1.2", "patch")).toThrow("X.Y.Z")
  })

  it("moves the unreleased entries under the new version", () => {
    const changelog = "# Changelog\n\n## [Unreleased]\n\n### Added\n\n- Footer.\n\n## [1.0.0] - 2026-10-17\n\n- Prvo.\n"

    expect(cutChangelog(changelog, "1.1.0", "2026-10-20")).toBe(
      "# Changelog\n\n## [Unreleased]\n\n## [1.1.0] - 2026-10-20\n\n### Added\n\n- Footer.\n\n## [1.0.0] - 2026-10-17\n\n- Prvo.\n",
    )
  })

  it("keeps Windows line endings and handles a changelog without earlier versions", () => {
    const changelog = "# Changelog\r\n\r\n## [Unreleased]\r\n\r\n- Prvo.\r\n"

    expect(cutChangelog(changelog, "1.0.0", "2026-10-17")).toBe(
      "# Changelog\r\n\r\n## [Unreleased]\r\n\r\n## [1.0.0] - 2026-10-17\r\n\r\n- Prvo.\r\n",
    )
  })

  it("refuses an empty release or a version that already exists", () => {
    expect(() => cutChangelog("## [Unreleased]\n\n## [1.0.0] - 2026-10-17\n", "1.1.0", "2026-10-20")).toThrow(
      "nema promena",
    )
    expect(() => cutChangelog("## [Unreleased]\n\n- A.\n\n## [1.1.0] - 2026-10-20\n", "1.1.0", "2026-10-20")).toThrow(
      "već ima verziju",
    )
    expect(() => cutChangelog("# Changelog\n", "1.1.0", "2026-10-20")).toThrow("Unreleased")
  })

  it("dates the release by the local calendar, not UTC", () => {
    expect(localDay(new Date(2026, 9, 20, 0, 30))).toBe("2026-10-20")
    expect(localDay(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05")
  })

  it("changes only the version in package.json", () => {
    const packageJson = '{\n  "name": "app",\n  "version": "1.0.0",\n  "dependencies": {}\n}\n'

    expect(setPackageVersion(packageJson, "1.1.0")).toBe(packageJson.replace("1.0.0", "1.1.0"))
  })

  it("finds the what's-new entry for a version", () => {
    expect(hasWhatsNew('{ version: "1.1.0", date: "2026-10-20" }', "1.1.0")).toBe(true)
    expect(hasWhatsNew('{ version: "1.1.0", date: "2026-10-20" }', "1.2.0")).toBe(false)
  })
})
