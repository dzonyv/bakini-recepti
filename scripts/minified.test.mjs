import { createRequire } from "node:module"
import { build } from "vite"
import { describe, expect, it } from "vitest"

// The other tests run the source. The minifier drops calls whose result is unused, which once
// removed the address repair from production only, so this one runs the minified code.
async function minified(entry, window) {
  const [{ output }] = await build({
    configFile: false,
    logLevel: "silent",
    build: {
      write: false,
      minify: true,
      lib: { entry, formats: ["cjs"] },
      rolldownOptions: { external: ["react"] },
    },
  })
  const module = { exports: {} }
  new Function("module", "exports", "require", "window", output[0].code)(
    module,
    module.exports,
    createRequire(import.meta.url),
    window,
  )
  return module.exports
}

describe("minified code", () => {
  it("still repairs an address that Clerk cannot decode, and only such an address", async () => {
    const opened = []
    const window = {
      location: { pathname: "/", search: "?pristup", hash: "#/recept/abc%" },
      history: { replaceState: (_state, _title, url) => opened.push(url) },
    }
    const { repairHash } = await minified("src/lib/route.ts", window)

    repairHash()
    expect(opened).toEqual(["/?pristup#/recept/abc%25"])

    window.location.hash = "#/recept/abc"
    repairHash()
    expect(opened).toHaveLength(1)
  })
})
