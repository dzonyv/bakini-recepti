import { describe, expect, it } from "vitest"

import { normalize } from "./normalize"

describe("normalize", () => {
  it("ignores case, diacritics and extra spaces, spelling đ as dj", () => {
    expect(normalize("  Đuveč  sa   ČORBOM ")).toBe("djuvec sa corbom")
    expect(normalize("Šećer, žito")).toBe("secer, zito")
  })
})
