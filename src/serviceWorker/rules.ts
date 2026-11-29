// Rules of the service worker (sw.ts), kept apart so they are tested without a browser.

/** How the service worker answers a request. */
export type Strategy =
  /** The app page: network first (latest release), the saved page when offline. */
  | "page"
  /** Bundled files: their names change with their content, so a saved copy is always right. */
  | "asset"
  /** Recipe photos from Convex storage: saved while viewed, at most MAX_PHOTOS. */
  | "photo"
  /** Everything else (version.json, Clerk, Convex API and WebSocket) goes to the network untouched. */
  | "network"

/** Recipe photos kept on the device; the oldest go first. */
export const MAX_PHOTOS = 60

/** Waiting longer than this for the page on a weak signal opens the saved page instead. */
export const PAGE_TIMEOUT_MS = 4000

export const SHELL_PREFIX = "bakini-shell-"

/** Recipe photos; the app deletes this cache on sign-out (src/lib/offlineStore.ts). */
export const PHOTO_CACHE = "bakini-photos"

/** Each release has its own cache of the app files; activation deletes the previous ones. */
export function shellCacheName(version: string) {
  return SHELL_PREFIX + version
}

export function staleShellCaches(names: readonly string[], current: string) {
  return names.filter((name) => name.startsWith(SHELL_PREFIX) && name !== current)
}

const ASSET_PATHS = ["assets/", "icons/", "demo-images/"]

const ASSET_FILES = ["manifest.webmanifest", "favicon.svg"]

/** Files the release always needs fresh; the service worker never answers them itself. */
const NEVER_CACHED = ["version.json", "sw.js"]

export function strategyFor(
  request: { method: string; mode: string; url: string },
  /** The service worker's scope, e.g. "https://example.com/". */
  scope: string,
): Strategy {
  if (request.method !== "GET") return "network"
  const url = new URL(request.url)
  const base = new URL(scope)

  if (url.origin === base.origin) {
    if (!url.pathname.startsWith(base.pathname)) return "network"
    const path = url.pathname.slice(base.pathname.length)
    if (NEVER_CACHED.includes(path)) return "network"
    if (request.mode === "navigate") return "page"
    if (ASSET_FILES.includes(path) || ASSET_PATHS.some((prefix) => path.startsWith(prefix))) return "asset"
    return "network"
  }

  if (url.protocol === "https:" && url.hostname.endsWith(".convex.cloud") && url.pathname.startsWith("/api/storage/"))
    return "photo"
  return "network"
}

/**
 * Files saved when a release is installed, relative to the app's base path: the page, its code
 * and styles, icons, demo photos and the Latin fonts. Fonts for other alphabets, source maps and
 * the files read fresh every time stay out.
 */
export function precacheList(files: readonly string[]) {
  const list = files.filter((file) => {
    if (NEVER_CACHED.includes(file) || file === "404.html" || file === "robots.txt") return false
    if (file.endsWith(".map")) return false
    if (/\.(woff2?|ttf)$/.test(file)) return /-latin(-ext)?-/.test(file)
    return file === "index.html" || ASSET_FILES.includes(file) || ASSET_PATHS.some((prefix) => file.startsWith(prefix))
  })
  return [...new Set(list)].sort()
}
