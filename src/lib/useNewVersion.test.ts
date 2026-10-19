import { act, renderHook } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import useNewVersion from "./useNewVersion"

const MINUTE = 60 * 1000

// Plain objects instead of Response: jsdom's Blob-backed Response breaks on Node 22.
function serve(body: unknown, ok = true) {
  const fetchMock = vi.fn(() => Promise.resolve({ ok, json: () => Promise.resolve(body) }))
  vi.stubGlobal("fetch", fetchMock)
  return fetchMock
}

async function advance(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms)
  })
}

describe("useNewVersion", () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it("stays quiet while the server has the running version", async () => {
    const fetchMock = serve({ version: "abc" })
    const { result } = renderHook(() => useNewVersion("abc", 10 * MINUTE))

    await advance(10 * MINUTE)

    expect(fetchMock).toHaveBeenCalledWith("/version.json", { cache: "no-store" })
    expect(result.current).toBe(false)
  })

  it("reports a newer version found by the periodic check", async () => {
    serve({ version: "def" })
    const { result } = renderHook(() => useNewVersion("abc", 10 * MINUTE))

    await advance(9 * MINUTE)
    expect(result.current).toBe(false)

    await advance(MINUTE)
    expect(result.current).toBe(true)
  })

  it("checks right away when the user returns to the tab", async () => {
    serve({ version: "def" })
    const { result } = renderHook(() => useNewVersion("abc", 10 * MINUTE))

    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"))
      await vi.advanceTimersByTimeAsync(0)
    })

    expect(result.current).toBe(true)
  })

  it("ignores network errors, missing files and unexpected content", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.reject(new TypeError("offline"))),
    )
    const { result, rerender } = renderHook(() => useNewVersion("abc", MINUTE))
    await advance(MINUTE)
    expect(result.current).toBe(false)

    serve({ version: "def" }, false)
    rerender()
    await advance(MINUTE)
    expect(result.current).toBe(false)

    serve("<!doctype html>")
    await advance(MINUTE)
    expect(result.current).toBe(false)
  })

  it("does not check without a running version (development server)", async () => {
    const fetchMock = serve({ version: "def" })
    const { result } = renderHook(() => useNewVersion(undefined, MINUTE))

    await advance(10 * MINUTE)

    expect(fetchMock).not.toHaveBeenCalled()
    expect(result.current).toBe(false)
  })

  it("stops checking once a new version was found", async () => {
    const fetchMock = serve({ version: "def" })
    renderHook(() => useNewVersion("abc", MINUTE))

    await advance(MINUTE)
    await advance(5 * MINUTE)

    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
