import { afterEach, describe, expect, it, vi } from "vitest"

// The newest release decides what a device has seen; here it is the first versioned one.
vi.mock("../help/whatsNew", () => ({
  WHATS_NEW: [{ version: "1.0.0", items: [{ icon: "book", title: "Moj dnevnik", text: "Beleške." }] }],
}))

const { whatsNewPending } = await import("./WhatsNew")

describe("what's new on this device", () => {
  afterEach(() => localStorage.clear())

  it("treats the id stored before versions as the 1.0.0 news", () => {
    localStorage.setItem("whatsNewSeen", "2026-10-16-kuhinja")

    expect(whatsNewPending(false)).toBe(false)
  })

  it("shows unseen news on a later visit and only records it on a first visit", () => {
    localStorage.setItem("whatsNewSeen", "0.9.0")
    expect(whatsNewPending(false)).toBe(true)

    localStorage.clear()
    expect(whatsNewPending(true)).toBe(false)
    expect(localStorage.getItem("whatsNewSeen")).toBe("1.0.0")
  })
})
