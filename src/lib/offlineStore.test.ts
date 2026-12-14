import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { MAX_OFFLINE_AGE_MS } from "./offlineRecipes"
import {
  claimOfflineData,
  listOfflineRecipes,
  readOfflineRecipe,
  removeOfflineRecipe,
  saveOfflineRecipe,
  type OfflineRecipe,
} from "./offlineStore"

const DAY = 24 * 60 * 60 * 1000

type Listener = (() => void) | null

/** Just enough of IndexedDB for offlineStore.ts: jsdom has none. */
class FakeRequest {
  result: unknown
  error: unknown = null
  onsuccess: Listener = null
  onerror: Listener = null
  onblocked: Listener = null
  onupgradeneeded: Listener = null
}

class FakeTransaction {
  oncomplete: Listener = null
  onerror: Listener = null
  onabort: Listener = null
  error = null
  private pending = 0
  private finished = false

  constructor(private readonly stores: Map<string, Map<unknown, unknown>>) {
    this.settleLater()
  }

  // Like a real transaction it commits once no request is left after the callbacks have run.
  private settleLater() {
    setTimeout(() => {
      if (this.pending === 0 && !this.finished) {
        this.finished = true
        this.oncomplete?.()
      }
    })
  }

  private request(work: () => unknown) {
    const request = new FakeRequest()
    this.pending++
    setTimeout(() => {
      request.result = work()
      this.pending--
      request.onsuccess?.()
      this.settleLater()
    })
    return request
  }

  objectStore(name: string) {
    const rows = this.stores.get(name)!
    return {
      get: (key: unknown) => this.request(() => structuredClone(rows.get(key))),
      getAll: () => this.request(() => [...rows.values()].map((row) => structuredClone(row))),
      put: (value: { id?: unknown }, key?: unknown) =>
        this.request(() => rows.set(key ?? value.id, structuredClone(value))),
      delete: (key: unknown) => this.request(() => rows.delete(key)),
    }
  }
}

class FakeIndexedDB {
  private readonly databases = new Map<string, Map<string, Map<unknown, unknown>>>()

  open(name: string) {
    const request = new FakeRequest()
    setTimeout(() => {
      let stores = this.databases.get(name)
      const created = !stores
      if (!stores) this.databases.set(name, (stores = new Map()))
      const db = {
        createObjectStore: (store: string) => stores.set(store, new Map()),
        transaction: () => new FakeTransaction(stores),
        close: () => {},
      }
      request.result = db
      if (created) request.onupgradeneeded?.()
      request.onsuccess?.()
    })
    return request
  }

  deleteDatabase(name: string) {
    const request = new FakeRequest()
    setTimeout(() => {
      this.databases.delete(name)
      request.onsuccess?.()
    })
    return request
  }
}

const recipe = (id: string, imageUrl: string | null = null) =>
  ({ id, title: `Recept ${id}`, imageUrl, externalImageUrl: null }) as unknown as OfflineRecipe

beforeEach(async () => {
  vi.stubGlobal("indexedDB", new FakeIndexedDB())
  await claimOfflineData("u1")
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("offline store", () => {
  it("does not open a copy the list already leaves out for its age", async () => {
    const now = 100 * DAY
    await saveOfflineRecipe(recipe("old"), now - MAX_OFFLINE_AGE_MS - 1)
    await saveOfflineRecipe(recipe("fresh"), now - MAX_OFFLINE_AGE_MS)

    expect((await listOfflineRecipes(now)).map((item) => item.id)).toEqual(["fresh"])
    expect(await readOfflineRecipe("old", now)).toBeUndefined()
    expect((await readOfflineRecipe("fresh", now))?.id).toBe("fresh")
  })

  it("removes a deleted recipe and its photo from the device", async () => {
    const photo = "https://test.convex.cloud/api/storage/photo-1"
    const photos = { delete: vi.fn(() => Promise.resolve(true)) }
    const open = vi.fn(() => Promise.resolve(photos))
    vi.stubGlobal("caches", { open })
    await saveOfflineRecipe(recipe("gone", photo))
    await saveOfflineRecipe(recipe("kept"))

    await removeOfflineRecipe("gone")

    expect(await readOfflineRecipe("gone")).toBeUndefined()
    expect((await listOfflineRecipes()).map((item) => item.id)).toEqual(["kept"])
    expect(open).toHaveBeenCalledWith("bakini-photos")
    expect(photos.delete).toHaveBeenCalledWith(photo)
  })

  it("does nothing when the recipe was never saved", async () => {
    await saveOfflineRecipe(recipe("kept"))

    await removeOfflineRecipe("missing")

    expect((await listOfflineRecipes()).map((item) => item.id)).toEqual(["kept"])
  })
})
