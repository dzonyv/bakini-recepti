import { useEffect, useState } from "react"

/**
 * What a screen looked like when the member left it (search, category, filters, loaded pages,
 * the menu's week, the scroll position), so coming back from a recipe shows the same place
 * again. Kept per entry of the browser's history, so going back twice past a newer visit to the
 * same screen still finds the older search. Kept in memory for this tab only: a reload starts
 * afresh, and signing out or another account forgets it all.
 */
const states = new Map<string, Map<string, unknown>>()

const scrolls = new Map<string, number>()

/** For each screen address, the history entry that showed it last, for "Nazad". */
const latest = new Map<string, string>()

/** Entries remembered at most; the oldest are forgotten first. */
const MAX_ENTRIES = 100

let owner: string | undefined

/** The history entry shown now. */
let current = ""

// Entry ids stay in the browser's history across a reload, while what is remembered does not,
// so ids from an earlier page load must never match new ones.
const LOAD = Math.random().toString(36).slice(2, 10)

let counter = 0

/** A new id for a history entry, kept in its `history.state`. */
export function newEntry() {
  counter += 1
  return `${LOAD}-${counter}`
}

/** The entry id kept in a history state, if it has one. */
export function entryOf(state: unknown) {
  const entry = (state as { entry?: unknown } | null)?.entry
  return typeof entry === "string" ? entry : undefined
}

/** The history entry shown now. */
export function currentEntry() {
  return current
}

/** For "Nazad": the history entry that showed the screen `hash` last, if any. */
export function lastEntryFor(hash: string) {
  return latest.get(hash)
}

/**
 * Called by the router whenever another history entry is shown. A new entry reached with
 * "Nazad" starts from what `copyFrom` (the screen's previous entry) remembered.
 */
export function arrive(entry: string, copyFrom?: string) {
  current = entry
  if (!copyFrom || copyFrom === entry) return
  const saved = states.get(copyFrom)
  if (saved) remember(entry, new Map(saved))
  const top = scrolls.get(copyFrom)
  if (top !== undefined) scrolls.set(entry, top)
}

function remember(entry: string, values: Map<string, unknown>) {
  states.delete(entry)
  states.set(entry, values)
  if (states.size > MAX_ENTRIES) {
    const oldest = states.keys().next().value!
    states.delete(oldest)
    scrolls.delete(oldest)
  }
}

/** Forgets everything remembered, e.g. on sign-out. */
export function forgetScreens() {
  states.clear()
  scrolls.clear()
  latest.clear()
  owner = undefined
  cancelScrollRestore()
}

/** Ties what is remembered to one account; another account starts with nothing. */
export function rememberScreensFor(userId: string) {
  if (owner !== undefined && owner !== userId) forgetScreens()
  owner = userId
}

/**
 * Like useState, but a history entry shown again (the browser's back or forward button, or
 * "Nazad") starts from the value it had when it was left. A new visit starts from `initial`.
 */
export function useRemembered<T>(key: string, initial: T | (() => T)) {
  const [entry] = useState(() => current)

  const [value, setValue] = useState<T>(() => {
    const saved = states.get(entry)
    if (saved?.has(key)) return saved.get(key) as T
    return typeof initial === "function" ? (initial as () => T)() : initial
  })

  useEffect(() => {
    const saved = states.get(entry) ?? new Map<string, unknown>()
    saved.set(key, value)
    if (!states.has(entry)) remember(entry, saved)
  }, [entry, key, value])

  return [value, setValue] as const
}

/** Notes how far the current entry, showing the screen `hash`, was scrolled, just before leaving it. */
export function leaveScreen(hash: string) {
  scrolls.set(current, document.documentElement.scrollTop)
  latest.set(hash, current)
}

let stopRestoring = () => {}

/** How long a restore waits for the screen's content (loaded live) to grow tall enough. */
const RESTORE_MS = 4000

/**
 * Scrolls back to where the history entry `entry` was left. Its content often arrives a moment later,
 * so this tries again on each frame until the page reaches the spot, the member scrolls or
 * taps themselves, or a few seconds pass.
 */
export function restoreScroll(entry: string) {
  stopRestoring()
  const top = scrolls.get(entry) ?? 0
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
