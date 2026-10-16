import { useCallback, useEffect, useRef, useState } from "react"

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
  | RecipeScreen

// The screen lives in the URL hash (#/omiljeni, #/recept/<id>), so a refresh or a shared
// link opens the same screen and the browser back button works. The hash needs no server
// rewrite rules. Unknown hashes (including Clerk's own sign-in steps) open the recipe list.
export function parseHash(hash: string): Screen {
  const path = hash.replace(/^#\/?/, "")
  if (path === "omiljeni") return { kind: "favorites" }
  if (path === "novi-recept") return { kind: "new" }
  if (path === "admin") return { kind: "admin" }
  if (path === "ostava") return { kind: "pantry" }
  if (path === "spisak") return { kind: "shopping" }
  if (path === "jelovnik") return { kind: "menu" }
  if (path === "nalog") return { kind: "account" }
  if (path === "pomoc") return { kind: "help" }
  const recipe = /^recept\/([^/]+)(\/izmena)?$/.exec(path)
  if (recipe)
    return {
      kind: recipe[2] ? "edit" : "detail",
      id: decodeURIComponent(recipe[1]),
    }
  return { kind: "list" }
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
    case "detail":
      return `#/recept/${encodeURIComponent(screen.id)}`
    case "edit":
      return `#/recept/${encodeURIComponent(screen.id)}/izmena`
    default:
      return "#/"
  }
}

const REQUESTED_SCREEN_KEY = "bakini-recepti:requested-screen"

/**
 * Before the sign-in form: keeps the requested app screen for after sign-in and clears the
 * hash, because Clerk's sign-in form uses the hash for its own steps.
 */
export function rememberRequestedScreen() {
  const screen = parseHash(window.location.hash)
  if (screen.kind === "list") return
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
  if (current.kind === "list" && requested) {
    window.history.replaceState(null, "", requested)
    return parseHash(requested)
  }
  return current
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
}

/**
 * Current screen from the URL and a navigate function. While the guard blocks, leaving the
 * screen (in the app or with the browser's back button) asks first.
 */
export function useScreen(guard?: LeaveGuard) {
  const [screen, setScreen] = useState(initialScreen)

  const current = useRef(screen)

  current.current = screen

  const guardRef = useRef(guard)

  guardRef.current = guard

  const show = useCallback((next: Screen, options?: NavigateOptions) => {
    const hash = screenHash(next)
    if (options?.replace) window.history.replaceState(null, "", hash)
    else if (window.location.hash !== hash) window.history.pushState(null, "", hash)
    // pushState and replaceState do not fire hashchange, so update the screen directly.
    setScreen(parseHash(hash))
    document.documentElement.scrollTop = 0
  }, [])

  useEffect(() => {
    const sync = () => {
      const next = parseHash(window.location.hash)
      if (screenHash(next) === screenHash(current.current)) return
      const leave = guardRef.current
      if (!leave?.blocks()) {
        setScreen(next)
        return
      }
      // The browser already moved; put the form's address back and ask.
      window.history.pushState(null, "", screenHash(current.current))
      void leave.confirmLeave().then((confirmed) => confirmed && show(next))
    }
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
