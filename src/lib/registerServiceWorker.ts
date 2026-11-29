/**
 * Registers the service worker (src/serviceWorker/sw.ts) that opens the app without the internet.
 * Production only: the Vite dev server serves source files a cached copy would get in the way of.
 */
export default function registerServiceWorker(enabled = import.meta.env.PROD) {
  if (!enabled || !("serviceWorker" in navigator)) return
  window.addEventListener("load", () => {
    // `updateViaCache: "none"`: the browser always asks the server for a newer sw.js.
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { updateViaCache: "none" }).catch(() => {
      // Without it the app still works online; there is just no offline copy.
    })
  })
}
