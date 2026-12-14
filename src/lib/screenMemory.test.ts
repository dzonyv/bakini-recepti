import { act, renderHook } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { useScreen } from "./route"
import { forgetScreens, rememberScreensFor, useRemembered } from "./screenMemory"

describe("returning to a screen", () => {
  // jsdom does no layout: the page scrolls as far as `height` lets it.
  let top = 0
  let height = 5000

  beforeEach(() => {
    top = 0
    height = 5000
    Object.defineProperty(document.documentElement, "scrollTop", {
      configurable: true,
      get: () => top,
      set: (value: number) => {
        top = Math.max(0, Math.min(value, height))
      },
    })
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((step) => window.setTimeout(() => step(0), 16))
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation((frame) => window.clearTimeout(frame))
  })

  afterEach(() => {
    delete (document.documentElement as Partial<HTMLElement>).scrollTop
    vi.useRealTimers()
  })

  it("scrolls back to where the list was left with 'Nazad', and to the top otherwise", () => {
    const { result } = renderHook(() => useScreen())
    top = 1200

    act(() => result.current[1]({ kind: "detail", id: "r1" }))
    expect(top).toBe(0)

    act(() => result.current[1]({ kind: "list" }, { back: true }))
    expect(top).toBe(1200)

    act(() => result.current[1]({ kind: "favorites" }))
    expect(top).toBe(0)
    act(() => result.current[1]({ kind: "list" }))
    expect(top).toBe(0)
  })

  it("waits for content that arrives later, but stops when the member scrolls", () => {
    vi.useFakeTimers()
    const { result } = renderHook(() => useScreen())
    top = 3000
    act(() => result.current[1]({ kind: "detail", id: "r1" }))

    // The list's recipes are still loading, so the page is short at first.
    height = 800
    act(() => result.current[1]({ kind: "list" }, { back: true }))
    expect(top).toBe(800)
    height = 5000
    act(() => vi.advanceTimersByTime(50))
    expect(top).toBe(3000)

    // Once the member scrolls themselves, a late restore no longer pulls the page back.
    top = 3000
    act(() => result.current[1]({ kind: "detail", id: "r1" }))
    height = 800
    act(() => result.current[1]({ kind: "list" }, { back: true }))
    window.dispatchEvent(new Event("wheel"))
    height = 5000
    top = 100
    act(() => vi.advanceTimersByTime(500))
    expect(top).toBe(100)
  })

  it("restores the browser's back button the same way", async () => {
    const { result } = renderHook(() => useScreen())
    top = 900
    act(() => result.current[1]({ kind: "detail", id: "r1" }))

    await act(async () => {
      window.history.back()
      await new Promise((resolve) => window.addEventListener("popstate", resolve, { once: true }))
    })

    expect(result.current[0]).toEqual({ kind: "list" })
    expect(top).toBe(900)
  })

  it("keeps the original scroll position through editing and a later visit to the list", async () => {
    const { result } = renderHook(() => useScreen())
    const go = (...args: Parameters<(typeof result.current)[1]>) => act(() => result.current[1](...args))
    top = 1200
    go({ kind: "detail", id: "r1" })
    go({ kind: "edit", id: "r1" })
    go({ kind: "detail", id: "r1" }, { replace: true })
    go({ kind: "list" })
    top = 400
    await act(async () => {
      const moved = new Promise((resolve) => window.addEventListener("popstate", resolve, { once: true }))
      window.history.back()
      await moved
    })
    go({ kind: "list" }, { back: true })
    expect(top).toBe(1200)
  })

  it("keeps a screen's values only for going back, and only for the same account", () => {
    rememberScreensFor("u1")
    const { result } = renderHook(() => useScreen())
    const go = (...args: Parameters<(typeof result.current)[1]>) => act(() => result.current[1](...args))
    const text = () => renderHook(() => useRemembered("list:text", "")).result.current[0]
    const type = (value: string) => {
      const list = renderHook(() => useRemembered("list:text", ""))
      act(() => list.result.current[1](value))
      list.unmount()
    }

    type("pasulj")
    go({ kind: "detail", id: "r1" })
    go({ kind: "list" }, { back: true })
    expect(text()).toBe("pasulj")

    // A new visit starts afresh, and "Nazad" then returns to the newest visit.
    go({ kind: "detail", id: "r1" })
    go({ kind: "list" })
    expect(text()).toBe("")
    type("sarma")
    go({ kind: "detail", id: "r1" })
    go({ kind: "list" }, { back: true })
    expect(text()).toBe("sarma")

    go({ kind: "detail", id: "r1" })
    rememberScreensFor("u1")
    go({ kind: "list" }, { back: true })
    expect(text()).toBe("sarma")
    go({ kind: "detail", id: "r1" })
    rememberScreensFor("u2")
    go({ kind: "list" }, { back: true })
    expect(text()).toBe("")
  })

  it("forgets everything on sign-out", () => {
    const { result } = renderHook(() => useScreen())
    const list = renderHook(() => useRemembered("list:text", ""))
    act(() => list.result.current[1]("pasulj"))
    list.unmount()
    act(() => result.current[1]({ kind: "detail", id: "r1" }))

    forgetScreens()
    act(() => result.current[1]({ kind: "list" }, { back: true }))
    expect(renderHook(() => useRemembered("list:text", "")).result.current[0]).toBe("")
  })
})
