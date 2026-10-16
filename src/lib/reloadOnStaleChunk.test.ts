import { describe, expect, it, vi } from "vitest"

import reloadOnStaleChunk from "./reloadOnStaleChunk"

function preloadError(target: EventTarget) {
  const event = new Event("vite:preloadError", { cancelable: true })
  target.dispatchEvent(event)
  return event
}

describe("reloadOnStaleChunk", () => {
  it("reloads once when a screen of the previous build is missing", () => {
    const target = new EventTarget() as Window
    const reload = vi.fn()
    reloadOnStaleChunk(target, reload, () => 1_000_000)

    const event = preloadError(target)

    expect(reload).toHaveBeenCalledTimes(1)
    // Handled: Vite does not rethrow, so no error screen flashes before the reload.
    expect(event.defaultPrevented).toBe(true)
  })

  it("lets the error through when it repeats right after a reload", () => {
    const target = new EventTarget() as Window
    const reload = vi.fn()
    let time = 1_000_000
    reloadOnStaleChunk(target, reload, () => time)

    preloadError(target)
    time += 10 * 1000
    const second = preloadError(target)

    expect(reload).toHaveBeenCalledTimes(1)
    expect(second.defaultPrevented).toBe(false)
  })

  it("reloads again for a later deploy", () => {
    const target = new EventTarget() as Window
    const reload = vi.fn()
    let time = 1_000_000
    reloadOnStaleChunk(target, reload, () => time)

    preloadError(target)
    time += 2 * 60 * 1000
    preloadError(target)

    expect(reload).toHaveBeenCalledTimes(2)
  })
})
