const RELOADED_AT = "staleChunkReloadAt"

/** A second failure this soon after reloading is not a deploy; let the error screen show it. */
const RETRY_AFTER_MS = 60 * 1000

/**
 * After a deploy the screens of the previous build are gone from the server, so opening one in an
 * old tab fails. Vite reports that as `vite:preloadError`; reloading loads the new build instead.
 */
export default function reloadOnStaleChunk(
  target: Window = window,
  reload: () => void = () => window.location.reload(),
  now: () => number = Date.now,
) {
  target.addEventListener("vite:preloadError", (event) => {
    let last = 0
    try {
      last = Number(sessionStorage.getItem(RELOADED_AT)) || 0
    } catch {
      // Storage blocked: still reload, and rely on the new build loading its own screens.
    }
    if (now() - last < RETRY_AFTER_MS) return

    try {
      sessionStorage.setItem(RELOADED_AT, String(now()))
    } catch {
      // See above.
    }
    event.preventDefault()
    reload()
  })
}
