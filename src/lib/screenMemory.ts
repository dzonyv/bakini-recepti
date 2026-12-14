import { useEffect, useState } from "react"

/**
 * What a screen looked like when the member left it (search, category, filters, loaded pages,
 * the menu's week, the scroll position), so coming back from a recipe shows the same place
 * again. Kept in memory for this tab only: a reload starts afresh, and signing out or another
 * account forgets it all.
 */
const states = new Map<string, unknown>()

const scrolls = new Map<string, number>()

let owner: string | undefined

/** Whether the screen shown now was reached by going back (the browser or "Nazad"). */
let arrivedBack = false

/** Called by the router whenever another screen is shown, by going back or not. */
export function arrive(back: boolean) {
  arrivedBack = back
}

/** Forgets everything remembered, e.g. on sign-out. */
export function forgetScreens() {
  states.clear()
  scrolls.clear()
  owner = undefined
  arrivedBack = false
  cancelScrollRestore()
}

/** Ties what is remembered to one account; another account starts with nothing. */
export function rememberScreensFor(userId: string) {
  if (owner !== undefined && owner !== userId) forgetScreens()
  owner = userId
}

/**
 * Like useState, but a screen reached by going back starts from the value it had when it was
 * left. Any other visit starts from `initial`.
 */
export function useRemembered<T>(key: string, initial: T | (() => T)) {
  const [value, setValue] = useState<T>(() =>
    arrivedBack && states.has(key)
      ? (states.get(key) as T)
      : typeof initial === "function"
        ? (initial as () => T)()
        : initial,
  )

  useEffect(() => {
    states.set(key, value)
  }, [key, value])

  return [value, setValue] as const
}

/** Notes how far the screen `hash` was scrolled, just before leaving it. */
export function leaveScreen(hash: string) {
  scrolls.set(hash, document.documentElement.scrollTop)
}

let stopRestoring = () => {}

/** How long a restore waits for the screen's content (loaded live) to grow tall enough. */
const RESTORE_MS = 4000

/**
 * Scrolls back to where the screen `hash` was left. Its content often arrives a moment later,
 * so this tries again on each frame until the page reaches the spot, the member scrolls or
 * taps themselves, or a few seconds pass.
 */
export function restoreScroll(hash: string) {
  stopRestoring()
  const top = scrolls.get(hash) ?? 0
  const root = document.documentElement
  root.scrollTop = top
  if (top === 0 || Math.abs(root.scrollTop - top) <= 1) return

  const until = Date.now() + RESTORE_MS
  let frame = 0
  const inputs = ["wheel", "touchstart", "keydown", "pointerdown"] as const
  const stop = () => {
    cancelAnimationFrame(frame)
    for (const input of inputs) window.removeEventListener(input, stop)
    stopRestoring = () => {}
  }
  const step = () => {
    root.scrollTop = top
    if (Math.abs(root.scrollTop - top) <= 1 || Date.now() > until) stop()
    else frame = requestAnimationFrame(step)
  }
  for (const input of inputs) window.addEventListener(input, stop, { passive: true })
  stopRestoring = stop
  frame = requestAnimationFrame(step)
}

/** Stops a restore still waiting, e.g. when the member moves on to another screen. */
export function cancelScrollRestore() {
  stopRestoring()
}
