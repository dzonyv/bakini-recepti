/// <reference lib="webworker" />
// The service worker: opens the app and the recipes it saved without the internet. vite.config.ts
// builds this file into dist/sw.js and fills in the release and its file list.
import { MAX_PHOTOS, PAGE_TIMEOUT_MS, PHOTO_CACHE, shellCacheName, staleShellCaches, strategyFor } from "./rules"

declare const self: ServiceWorkerGlobalScope
declare const __SW_VERSION__: string
declare const __SW_PRECACHE__: string[]

const SHELL = shellCacheName(__SW_VERSION__)

// Servers answer with `Vary: Origin`; module scripts send an Origin header that the saved copy
// was fetched without, so matching must ignore Vary or nothing would be found offline.
const MATCH = { ignoreVary: true }

const scope = () => self.registration.scope

const pageUrl = () => new URL("index.html", scope()).href

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL)
      .then((cache) => cache.addAll(__SW_PRECACHE__.map((file) => new URL(file, scope()).href)))
      // A new release takes over at once; the "Osveži" banner then loads it from this cache.
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(staleShellCaches(names, SHELL).map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener("fetch", (event) => {
  const strategy = strategyFor(event.request, scope())
  if (strategy === "page") event.respondWith(page(event.request))
  else if (strategy === "asset") event.respondWith(asset(event.request))
  else if (strategy === "photo") event.respondWith(photo(event.request))
})

/** Network first, so a release is visible right away; the saved page when the signal is gone or too weak. */
async function page(request: Request) {
  const network = fetch(request).then(async (response) => {
    if (response.ok) await (await caches.open(SHELL)).put(pageUrl(), response.clone())
    return response
  })
  // Answered from the saved page after a timeout, the late failure must not surface as an error.
  network.catch(() => undefined)
  const saved = async () => (await caches.match(pageUrl(), MATCH)) ?? network
  const timeout = new Promise<"timeout">((resolve) => setTimeout(() => resolve("timeout"), PAGE_TIMEOUT_MS))
  try {
    const first = await Promise.race([network, timeout])
    return first === "timeout" ? await saved() : first
  } catch {
    return saved()
  }
}

async function asset(request: Request) {
  const saved = await caches.match(request, MATCH)
  if (saved) return saved
  const response = await fetch(request)
  if (response.ok) await (await caches.open(SHELL)).put(request, response.clone())
  return response
}

/** Storage URLs never change their content, so a saved photo is shown without asking the network. */
async function photo(request: Request) {
  const cache = await caches.open(PHOTO_CACHE)
  const saved = await cache.match(request.url, MATCH)
  if (saved) return saved
  let response: Response
  try {
    // A CORS copy keeps its real size in the storage quota; an opaque one would not.
    response = await fetch(request.url, { mode: "cors", credentials: "omit" })
  } catch {
    return fetch(request)
  }
  if (response.ok) {
    await cache.put(request.url, response.clone())
    const keys = await cache.keys()
    // Keys keep insertion order: the first ones are the oldest photos.
    await Promise.all(keys.slice(0, Math.max(0, keys.length - MAX_PHOTOS)).map((key) => cache.delete(key)))
  }
  return response
}
