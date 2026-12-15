import type { FunctionReturnType } from "convex/server"

import type { api } from "../../convex/_generated/api"
import { PHOTO_CACHE } from "../serviceWorker/rules"
import { isFreshOffline, ownerChanged, pruneOffline, withOwnImages, type OfflineEntry } from "./offlineRecipes"

/**
 * A recipe exactly as `recipes.get` returns it, saved for reading without the internet. Copies
 * saved by an app version before the recipe's origin existed have no `origin` field.
 */
export type OfflineRecipe = Omit<FunctionReturnType<typeof api.recipes.get>, "origin"> & { origin?: string | null }

const DB_NAME = "bakini-offline"
const RECIPES = "recipes"
const META = "meta"

function available() {
  return typeof indexedDB !== "undefined"
}

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1)
    request.onupgradeneeded = () => {
      request.result.createObjectStore(RECIPES, { keyPath: "id" })
      request.result.createObjectStore(META)
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

function done(request: IDBRequest): Promise<unknown> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function withStores<T>(mode: IDBTransactionMode, run: (tx: IDBTransaction) => Promise<T>): Promise<T> {
  const db = await open()
  try {
    const tx = db.transaction([RECIPES, META], mode)
    const finished = new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
      tx.onabort = () => reject(tx.error)
    })
    const result = await run(tx)
    await finished
    return result
  } finally {
    db.close()
  }
}

// Saves wait until the account has claimed the cache, so a recipe opened right after signing in
// never lands next to another account's recipes.
let claimed: Promise<void> | undefined
let onFirstClaim: () => void = () => {}
const firstClaim = new Promise<void>((resolve) => (onFirstClaim = resolve))

/**
 * Called once the signed-in account is known: a cache left by another account is deleted before
 * anything of the new account is saved.
 */
export async function claimOfflineData(owner: string) {
  if (!available()) return
  claimed = (async () => {
    try {
      const stored = await withStores("readonly", (tx) => done(tx.objectStore(META).get("owner")))
      if (ownerChanged(typeof stored === "string" ? stored : undefined, owner)) await clearOfflineData()
      await withStores("readwrite", (tx) => done(tx.objectStore(META).put(owner, "owner")))
    } catch {
      // Private mode or blocked storage: the app simply works without the offline copy.
    }
  })()
  await claimed
  onFirstClaim()
}

/** Saves a recipe the member just opened, then drops the oldest beyond the limits. */
export async function saveOfflineRecipe(recipe: OfflineRecipe, now = Date.now()) {
  if (!available()) return
  await (claimed ?? firstClaim)
  try {
    await withStores("readwrite", async (tx) => {
      const store = tx.objectStore(RECIPES)
      await done(store.put({ id: recipe.id, savedAt: now, recipe } satisfies OfflineEntry<OfflineRecipe>))
      const entries = (await done(store.getAll())) as OfflineEntry<OfflineRecipe>[]
      for (const id of pruneOffline(entries, now).drop) store.delete(id)
    })
  } catch {
    // See claimOfflineData.
  }
}

/** One saved recipe; like the list, none past the age limit. */
export async function readOfflineRecipe(id: string, now = Date.now()): Promise<OfflineRecipe | undefined> {
  if (!available()) return undefined
  try {
    const entry = (await withStores("readonly", (tx) => done(tx.objectStore(RECIPES).get(id)))) as
      | OfflineEntry<OfflineRecipe>
      | undefined
    if (!entry || !isFreshOffline(entry, now)) return undefined
    return withOwnImages(entry.recipe, import.meta.env.VITE_CONVEX_URL)
  } catch {
    return undefined
  }
}

/** A recipe deleted on the server: its copy and photo leave the device, so "Sačuvani recepti" no longer offers it. */
export async function removeOfflineRecipe(id: string) {
  if (!available()) return
  try {
    const photo = await withStores("readwrite", async (tx) => {
      const store = tx.objectStore(RECIPES)
      const entry = (await done(store.get(id))) as OfflineEntry<OfflineRecipe> | undefined
      store.delete(id)
      return entry?.recipe.imageUrl
    })
    if (photo && typeof caches !== "undefined") await (await caches.open(PHOTO_CACHE)).delete(photo)
  } catch {
    // See claimOfflineData.
  }
}

/** Saved recipes, most recently opened first, without those past the age limit. */
export async function listOfflineRecipes(now = Date.now()): Promise<OfflineRecipe[]> {
  if (!available()) return []
  try {
    const entries = (await withStores("readonly", (tx) =>
      done(tx.objectStore(RECIPES).getAll()),
    )) as OfflineEntry<OfflineRecipe>[]
    return pruneOffline(entries, now).keep.map((entry) => withOwnImages(entry.recipe, import.meta.env.VITE_CONVEX_URL))
  } catch {
    return []
  }
}

/** Sign-out: nothing of the account stays on the device (recipes and their photos). */
export async function clearOfflineData() {
  const work: Promise<unknown>[] = []
  if (available())
    work.push(
      new Promise<void>((resolve) => {
        const request = indexedDB.deleteDatabase(DB_NAME)
        request.onsuccess = request.onerror = request.onblocked = () => resolve()
      }),
    )
  if (typeof caches !== "undefined") work.push(caches.delete(PHOTO_CACHE).catch(() => false))
  await Promise.all(work)
}
