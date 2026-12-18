import { useCallback, useEffect, useRef, useState } from "react"

import {
  arrive,
  cancelScrollRestore,
  currentEntry,
  entryOf,
  lastEntryFor,
  leaveScreen,
  newEntry,
  recipeSource,
  restoreScroll,
} from "./screenMemory"

import { parseShareLink } from "./shareLink"

type RecipeScreen = {
  kind: "detail" | "edit"

  id: string
}

export type Screen =
  | { kind: "list" }
  | { kind: "favorites" }
  | { kind: "new" }
  | { kind: "admin" }
  | { kind: "pantry" }
  | { kind: "shopping" }
  | { kind: "menu" }
  | { kind: "account" }
  | { kind: "help" }
  // "Porodični kuvar": a booklet of chosen recipes to print or save as PDF.
  | { kind: "cookbook" }
  // Simple mode: all categories, one category's recipes and the search screen.
  | { kind: "categories" }
  | { kind: "category"; slug: string }
  | { kind: "search" }
  | { kind: "notFound"; hash: string }
  | RecipeScreen

// The screen lives in the URL hash (#/omiljeni, #/recept/<id>), so a refresh or a shared
// link opens the same screen and the browser back button works. The hash needs no server
// rewrite rules. An empty hash opens the recipe list; any other unknown hash is "not found".
// Clerk's own sign-in steps (#/factor-one) are left over only right after sign-in, and
// initialScreen replaces them with the screen remembered before the sign-in form.
// A hand-typed or truncated address can hold a broken escape such as "abc%", which
// decodeURIComponent rejects; such an address is "not found" rather than a crash.
function decodeSegment(segment: string): string | undefined {
  try {
    return decodeURIComponent(segment)
  } catch {
    return undefined
  }
}

export function parseHash(hash: string): Screen {
  const path = hash.replace(/^#\/?/, "")
  if (path === "") return { kind: "list" }
  if (path === "omiljeni") return { kind: "favorites" }
  if (path === "novi-recept") return { kind: "new" }
  if (path === "admin") return { kind: "admin" }
  if (path === "ostava") return { kind: "pantry" }
  if (path === "spisak") return { kind: "shopping" }
  if (path === "jelovnik") return { kind: "menu" }
  if (path === "nalog") return { kind: "account" }
  if (path === "pomoc") return { kind: "help" }
  if (path === "kuvar") return { kind: "cookbook" }
  if (path === "kategorije") return { kind: "categories" }
  if (path === "pretraga") return { kind: "search" }
  const notFound: Screen = { kind: "notFound", hash: "#/" + path }
  // A shared link opens the recipe itself for a member; App shows it to everyone else.
  const shared = parseShareLink(hash)
  if (shared) return { kind: "detail", id: shared.recipeId }
  const category = /^kategorija\/([^/]+)$/.exec(path)
  if (category) {
    const slug = decodeSegment(category[1])
    return slug === undefined ? notFound : { kind: "category", slug }
  }
  const recipe = /^recept\/([^/]+)(\/izmena)?$/.exec(path)
  if (recipe) {
    const id = decodeSegment(recipe[1])
    return id === undefined ? notFound : { kind: recipe[2] ? "edit" : "detail", id }
  }
  return notFound
}

export function screenHash(screen: Screen): string {
  switch (screen.kind) {
    case "favorites":
      return "#/omiljeni"
    case "new":
      return "#/novi-recept"
    case "admin":
      return "#/admin"
    case "pantry":
      return "#/ostava"
    case "shopping":
      return "#/spisak"
    case "menu":
      return "#/jelovnik"
    case "account":
      return "#/nalog"
    case "help":
      return "#/pomoc"
    case "cookbook":
      return "#/kuvar"
    case "categories":
      return "#/kategorije"
    case "category":
      return `#/kategorija/${encodeURIComponent(screen.slug)}`
    case "search":
      return "#/pretraga"
    case "detail":
      return `#/recept/${encodeURIComponent(screen.id)}`
    case "edit":
      return `#/recept/${encodeURIComponent(screen.id)}/izmena`
    case "notFound":
      return screen.hash
    default:
      return "#/"
  }
}

/**
 * Escapes the "%" signs of a hash that cannot be decoded, such as "#/recept/abc%". Clerk decodes
 * the hash while it loads and fails on such an address, which would leave the app on the screen
 * for a missing connection. Clerk then writes the decoded form back to the address, so signed-in
 * members can still see "abc%" there; parseHash reads both forms as something that does not exist.
 */
export function repairHash() {
  const { pathname, search, hash } = window.location
  if (!canDecode(hash)) window.history.replaceState(null, "", pathname + search + hash.replace(/%/g, "%25"))
}

/** Uses the decoded text on purpose: the minifier removes a decodeURI call whose result is unused. */
function canDecode(hash: string): boolean {
  try {
    return typeof decodeURI(hash) === "string"
  } catch {
    return false
  }
}

const REQUESTED_SCREEN_KEY = "bakini-recepti:requested-screen"

/**
 * Before the sign-in form: keeps the requested app screen for after sign-in and clears the
 * hash, because Clerk's sign-in form uses the hash for its own steps. The recipe list is kept
 * too, and an unknown hash becomes the list: if the form is opened again mid sign-in, the hash
 * is Clerk's step, and a Clerk step left in the hash after sign-in must not read as "not found".
 */
export function rememberRequestedScreen() {
  const parsed = parseHash(window.location.hash)
  const screen: Screen = parsed.kind === "notFound" ? { kind: "list" } : parsed
  try {
    sessionStorage.setItem(REQUESTED_SCREEN_KEY, screenHash(screen))
  } catch {
    // Storage can be unavailable; the visitor then starts on the recipe list.
  }
  window.history.replaceState(null, "", window.location.pathname + window.location.search)
}

function initialScreen(): Screen {
  let requested: string | null = null
  try {
    requested = sessionStorage.getItem(REQUESTED_SCREEN_KEY)
    sessionStorage.removeItem(REQUESTED_SCREEN_KEY)
  } catch {
    // Storage can be unavailable; use the URL only.
  }
  const current = parseHash(window.location.hash)
  if ((current.kind === "list" || current.kind === "notFound") && requested) {
    window.history.replaceState(null, "", requested)
    return parseHash(requested)
  }
  return current
}

/**
 * The id of the history entry shown now, kept in `history.state`; one is given to an entry that
 * has none (the first page, or an address typed by hand).
 */
function claimEntry() {
  const known = entryOf(window.history.state)
  if (known) return known
  const entry = newEntry()
  window.history.replaceState({ entry }, "", window.location.href)
  return entry
}

export type LeaveGuard = {
  /** True while leaving the current screen would lose something (an unsaved form). */
  blocks: () => boolean

  /** Asks whether to leave anyway. */
  confirmLeave: () => Promise<boolean>
}

type NavigateOptions = {
  /** Replaces the current history entry instead of adding one. */
  replace?: boolean

  /** Skips the leave guard, e.g. right after the form was saved. */
  force?: boolean

  /**
   * Returns to a screen ("Nazad"): it opens as it was left, at the same scroll position, like
   * the browser's back button. Other navigation opens a screen at the top.
   */
  back?: boolean
}

/**
 * Current screen from the URL and a navigate function. While the guard blocks, leaving the
 * screen (in the app or with the browser's back button) asks first.
 */
export function useScreen(guard?: LeaveGuard) {
  const [screen, setScreen] = useState(() => {
    const first = initialScreen()
    arrive(claimEntry())
    return first
  })

  const current = useRef(screen)

  current.current = screen

  const guardRef = useRef(guard)

  guardRef.current = guard

  // Set when the next screen is reached by going back, so it scrolls to where it was left.
  const restore = useRef(false)

  const show = useCallback((next: Screen, options?: NavigateOptions) => {
    const hash = screenHash(next)
    leaveScreen(screenHash(current.current))
    // The same screen again keeps its history entry; any other gets a new one.
    if (options?.replace || window.location.hash !== hash) {
      const entry = newEntry()
      if (options?.replace) window.history.replaceState({ entry }, "", hash)
      else window.history.pushState({ entry }, "", hash)

      // A recipe and its edit form share the visit that opened them. A later search at
      // the same address must not change where this recipe's "Nazad" leads.
      const previous = current.current
      const fromRecipe = previous.kind === "detail" || previous.kind === "edit"
      if (options?.back) {
        arrive(entry, { copyFrom: fromRecipe ? recipeSource()?.entry : lastEntryFor(hash) })
      } else if ((next.kind === "detail" || next.kind === "edit") && previous.kind !== "new") {
        arrive(entry, { recipeFrom: fromRecipe ? recipeSource() : { entry: currentEntry(), screen: previous } })
      } else {
        arrive(entry)
      }
      restore.current = options?.back === true
    }
    // pushState and replaceState do not fire hashchange, so update the screen directly.
    setScreen(parseHash(hash))
    cancelScrollRestore()
    document.documentElement.scrollTop = 0
  }, [])

  // A screen reached by going back scrolls to where it was left, once it has rendered.
  const shownHash = screenHash(screen)
  useEffect(() => {
    if (!restore.current) return
    restore.current = false
    restoreScroll(currentEntry())
  }, [shownHash])

  useEffect(() => {
    const sync = () => {
      const next = parseHash(window.location.hash)
      if (screenHash(next) === screenHash(current.current)) return
      const leave = guardRef.current
      if (!leave?.blocks()) {
        leaveScreen(screenHash(current.current))
        // The browser's back and forward buttons return to an entry as it was left. (Browsers
        // differ in whether popstate or hashchange comes first, so both are handled alike.)
        arrive(claimEntry())
        restore.current = true
        // Both events may arrive before React renders; the second must see the new screen.
        current.current = next
        setScreen(next)
        return
      }
      // The browser already moved; put the form's address back and ask.
      window.history.pushState({ entry: currentEntry() }, "", screenHash(current.current))
      void leave.confirmLeave().then((confirmed) => confirmed && show(next))
    }
    // The app puts the scroll position back itself, once the screen's content has arrived.
    window.history.scrollRestoration = "manual"
    // Back/forward between our own history entries fires popstate; typed URLs fire hashchange.
    window.addEventListener("hashchange", sync)
    window.addEventListener("popstate", sync)
    return () => {
      window.removeEventListener("hashchange", sync)
      window.removeEventListener("popstate", sync)
    }
  }, [show])

  const navigate = useCallback(
    (next: Screen, options?: NavigateOptions) => {
      const leave = guardRef.current
      if (options?.force || screenHash(next) === screenHash(current.current) || !leave?.blocks()) {
        show(next, options)
        return
      }
      void leave.confirmLeave().then((confirmed) => confirmed && show(next, options))
    },
    [show],
  )

  return [screen, navigate] as const
}
