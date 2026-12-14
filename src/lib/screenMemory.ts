import { useEffect, useState } from "react"

import type { Screen } from "./route"

type RecipeSource = { entry: string; screen: Screen }

type Visit = {
  values: Map<string, unknown>
  top?: number
  recipeFrom?: RecipeSource
}

/**
 * What a screen looked like when the member left it (search, category, filters, loaded pages,
 * the menu's week, the scroll position), so coming back from a recipe shows the same place
 * again. Kept per entry of the browser's history, so going back twice past a newer visit to the
 * same screen still finds the older search. Kept in memory for this tab only: a reload starts
 * afresh, and signing out or another account forgets it all.
 */
const visits = new Map<string, Visit>()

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

/** Which visit opened this recipe, including after browser back/forward navigation. */
export function recipeSource() {
  return visits.get(current)?.recipeFrom
}

/**
 * Called by the router whenever another history entry is shown. A new entry reached with
 * "Nazad" starts from what `copyFrom` (the screen's previous entry) remembered.
 */
export function arrive(entry: string, options: { copyFrom?: string; recipeFrom?: RecipeSource } = {}) {
  current = entry
  if (visits.has(entry)) return
  const saved = options.copyFrom ? visits.get(options.copyFrom) : undefined
  remember(entry, { values: new Map(saved?.values), top: saved?.top, recipeFrom: options.recipeFrom })
}

function remember(entry: string, visit: Visit) {
  visits.set(entry, visit)
  if (visits.size > MAX_ENTRIES) {
    const oldest = visits.keys().next().value!
    visits.delete(oldest)
    for (const [hash, id] of latest) if (id === oldest) latest.delete(hash)
  }
  return visit
}

function visitFor(entry: string) {
  return visits.get(entry) ?? remember(entry, { values: new Map() })
}

/** Forgets everything remembered, e.g. on sign-out. */
export function forgetScreens() {
  visits.clear()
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
    const saved = visits.get(entry)?.values
    if (saved?.has(key)) return saved.get(key) as T
    return typeof initial === "function" ? (initial as () => T)() : initial
  })

  useEffect(() => {
    visitFor(entry).values.set(key, value)
  }, [entry, key, value])

  return [value, setValue] as const
}

/** Notes how far the current entry, showing the screen `hash`, was scrolled, just before leaving it. */
export function leaveScreen(hash: string) {
  visitFor(current).top = document.documentElement.scrollTop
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
  const top = visits.get(entry)?.top ?? 0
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
