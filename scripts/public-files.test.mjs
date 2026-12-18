import { execFileSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"

// Vercel builds from the files as git stores them and does not download Git LFS content, so these
// tests read the git index: a local checkout shows the real image even when git holds a pointer.
const git = (...args) => execFileSync("git", args, { maxBuffer: 32 * 1024 * 1024 })
const stored = (file) => git("cat-file", "blob", `:${file}`)

const PNG_SIGNATURE = "89504e470d0a1a0a"

/** Size from the IHDR chunk, which always comes first in a PNG. */
function pngSize(file) {
  const bytes = stored(file)
  expect(bytes.subarray(0, 8).toString("hex"), `${file} is not a PNG in git`).toBe(PNG_SIGNATURE)
  return `${bytes.readUInt32BE(16)}x${bytes.readUInt32BE(20)}`
}

describe("public files", () => {
  it("are stored in git itself, not as Git LFS pointers", () => {
    const files = git("ls-files", "-z", "public").toString("utf8").split("\0").filter(Boolean)
    expect(files).toContain("public/manifest.webmanifest")
    const pointers = files.filter((file) =>
      stored(file).subarray(0, 40).toString("latin1").startsWith("version https://git-lfs"),
    )
    expect(pointers).toEqual([])
  })

  it("include every icon the browser needs to install the app", () => {
    const manifest = JSON.parse(readFileSync("public/manifest.webmanifest", "utf8"))
    expect(manifest.icons.map((icon) => icon.sizes)).toEqual(expect.arrayContaining(["192x192", "512x512"]))
    for (const icon of manifest.icons) expect(pngSize(`public/${icon.src}`)).toBe(icon.sizes)
    expect(pngSize("public/icons/apple-touch-icon.png")).toBe("180x180")
  })
})
