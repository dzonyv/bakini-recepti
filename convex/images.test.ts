import { convexTest } from "convex-test"
import { ConvexError } from "convex/values"
import { afterEach, describe, expect, it, vi } from "vitest"

import { api, internal } from "./_generated/api"
import type { Id } from "./_generated/dataModel"
import { UPLOAD_DEFAULTS } from "./images"
import { MAX_IMAGE_BYTES, readAtMost, sniffImageType } from "./lib/imageFile"
import schema from "./schema"
import { modules } from "./test.setup"

const author = { tokenIdentifier: "clerk|author" }
const other = { tokenIdentifier: "clerk|other" }
const pending = { tokenIdentifier: "clerk|pending" }
const disabled = { tokenIdentifier: "clerk|disabled" }
const unknown = { tokenIdentifier: "clerk|unknown" }

type Identity = { tokenIdentifier: string }

const HOUR_MS = 60 * 60 * 1000

const SIGNATURES: Record<string, number[]> = {
  "image/jpeg": [0xff, 0xd8, 0xff, 0xe0],
  "image/png": [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  "image/webp": [0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50],
}

/** File bytes that start like a real photo of the given type. */
function photo(type = "image/jpeg", size = 32) {
  const bytes = new Uint8Array(size)
  bytes.set(SIGNATURES[type].slice(0, size))
  return bytes
}

const REJECTED = { code: "VALIDATION_FAILED", message: "Slika mora biti JPEG, PNG ili WebP do 5 MB." }

async function setup() {
  const t = convexTest(schema, modules)
  await t.mutation(internal.seed.run, {})
  await t.run(async (ctx) => {
    for (const [token, name, status] of [
      [author.tokenIdentifier, "Autor", "ACTIVE"],
      [other.tokenIdentifier, "Drugi", "ACTIVE"],
      [pending.tokenIdentifier, "Novi", "PENDING"],
      [disabled.tokenIdentifier, "Bivsi", "DISABLED"],
    ] as const)
      await ctx.db.insert("users", {
        tokenIdentifier: token,
        email: `${name}@example.test`,
        displayName: name,
        role: "USER",
        status,
      })
  })
  const { categoryId, ingredientId } = await t.run(async (ctx) => ({
    categoryId: (await ctx.db.query("categories").first())!._id,
    ingredientId: (await ctx.db.query("ingredients").first())!._id,
  }))
  const recipeId = await t.withIdentity(author).mutation(api.recipes.create, {
    recipe: {
      title: "Sarma",
      description: null,
      categoryId,
      prepTimeMinutes: 180,
      servings: 8,
      difficulty: "HARD",
      imageUrl: null,
      ingredients: [{ ingredientId, quantity: null, unit: null, note: null }],
      steps: ["Uviti sarmu."],
    },
  })
  const upload = (
    identity: Identity | null,
    body: Uint8Array<ArrayBuffer> | string = photo(),
    type = "image/jpeg",
    options: { recipe?: string; headers?: Record<string, string> } = {},
  ) =>
    (identity ? t.withIdentity(identity) : t).fetch(`/images/upload?recipeId=${options.recipe ?? recipeId}`, {
      method: "POST",
      headers: { "Content-Type": type, ...options.headers },
      body,
    })
  // A file stored outside the upload, as the earlier upload URLs did.
  const store = (bytes = 10) =>
    t.run((ctx) => ctx.storage.store(new Blob([new Uint8Array(bytes)], { type: "image/jpeg" })))
  const exists = (id: Id<"_storage">) => t.run(async (ctx) => (await ctx.db.system.get(id)) !== null)
  const files = () => t.run(async (ctx) => await ctx.db.system.query("_storage").collect())
  const quotaRows = () => t.run(async (ctx) => (await ctx.db.query("imageUploads").collect()).length)
  const imageOf = (id: Id<"recipes"> = recipeId) => t.run(async (ctx) => (await ctx.db.get(id))!.imageId)
  return { t, recipeId, upload, store, exists, files, quotaRows, imageOf }
}

async function code(promise: Promise<unknown>) {
  try {
    await promise
  } catch (error) {
    return error instanceof ConvexError ? (error.data as { code: string }).code : String(error)
  }
  return "no error"
}

async function refusal(response: Response) {
  return { status: response.status, ...((await response.json()) as { code: string; message: string }) }
}

describe("recipe photo upload", () => {
  afterEach(() => vi.useRealTimers())

  it("attaches, replaces and removes a photo, deleting files that are no longer used", async () => {
    const { t, upload, files, imageOf, exists, recipeId } = await setup()
    const as = t.withIdentity(author)

    const response = await upload(author)
    expect(response.status).toBe(204)
    expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*")
    const first = (await imageOf())!
    // convex-test keeps no content type; the size shows the bytes arrived whole.
    expect((await files()).find((file) => file._id === first)).toMatchObject({ size: 32 })
    const detail = await as.query(api.recipes.get, { id: recipeId })
    expect(detail.imageUrl).toMatch(/^https?:\/\//)
    expect(detail).toMatchObject({ hasUploadedImage: true, externalImageUrl: null })
    expect((await as.query(api.recipes.list, { q: "sarma" })).items[0].imageUrl).toBe(detail.imageUrl)

    expect((await upload(author, photo("image/webp"), "image/webp")).status).toBe(204)
    const second = (await imageOf())!
    expect(await exists(first)).toBe(false)
    expect(await files()).toHaveLength(1)

    await as.mutation(api.images.removeRecipeImage, { recipeId })
    expect(await exists(second)).toBe(false)
    expect(await as.query(api.recipes.get, { id: recipeId })).toMatchObject({ imageUrl: null, hasUploadedImage: false })
  })

  it("keeps the photo when the recipe text is edited", async () => {
    const { t, recipeId, upload } = await setup()
    const as = t.withIdentity(author)
    await upload(author, photo("image/png"), "image/png")
    const before = await as.query(api.recipes.get, { id: recipeId })

    await as.mutation(api.recipes.update, {
      id: recipeId,
      version: before.version,
      recipe: {
        title: "Sarma od kiselog kupusa",
        description: null,
        categoryId: before.category!.id,
        prepTimeMinutes: 180,
        servings: 8,
        difficulty: "HARD",
        imageUrl: before.externalImageUrl,
        ingredients: before.ingredients.map(({ ingredientId }) => ({
          ingredientId,
          quantity: null,
          unit: null,
          note: null,
        })),
        steps: ["Uviti sarmu."],
      },
    })

    expect((await as.query(api.recipes.get, { id: recipeId })).imageUrl).toBe(before.imageUrl)
  })

  it("recognizes photos by their first bytes and reads a body only up to the limit", async () => {
    expect(sniffImageType(photo("image/jpeg"))).toBe("image/jpeg")
    expect(sniffImageType(photo("image/png"))).toBe("image/png")
    expect(sniffImageType(photo("image/webp"))).toBe("image/webp")
    expect(sniffImageType(new TextEncoder().encode("<svg xmlns='http://www.w3.org/2000/svg'/>"))).toBeUndefined()
    expect(sniffImageType(new TextEncoder().encode("%PDF-1.7"))).toBeUndefined()
    expect(sniffImageType(new Uint8Array([0xff, 0xd8]))).toBeUndefined()

    const body = (size: number) => new Response(new Uint8Array(size)).body
    expect((await readAtMost(body(1000), 1000))!.length).toBe(1000)
    expect(await readAtMost(body(1001), 1000)).toBeNull()
    expect((await readAtMost(null, 1000))!.length).toBe(0)
  })

  it("refuses files that are not JPEG, PNG or WebP before storing anything", async () => {
    const { upload, files, imageOf } = await setup()

    expect(await refusal(await upload(author, "%PDF-1.7", "application/pdf"))).toEqual({ status: 415, ...REJECTED })
    expect(await refusal(await upload(author, "<svg/>", "image/svg+xml"))).toEqual({ status: 415, ...REJECTED })
    // The declared type has to match the file itself.
    expect(await refusal(await upload(author, photo("image/png"), "image/jpeg"))).toEqual({ status: 415, ...REJECTED })
    expect(await refusal(await upload(author, "<svg/>", "image/jpeg"))).toEqual({ status: 415, ...REJECTED })
    expect(await refusal(await upload(author, new Uint8Array(0), "image/jpeg"))).toEqual({ status: 415, ...REJECTED })

    expect(await files()).toHaveLength(0)
    expect(await imageOf()).toBeFalsy()
  })

  it("refuses photos over 5 MB, by the declared length or by the bytes, before storing anything", async () => {
    const { upload, files, quotaRows, imageOf } = await setup()

    const declared = await upload(author, photo(), "image/jpeg", {
      headers: { "Content-Length": String(MAX_IMAGE_BYTES + 1) },
    })
    expect(await refusal(declared)).toEqual({ status: 413, ...REJECTED })
    // Refused from the header alone, before the quota is spent.
    expect(await quotaRows()).toBe(0)

    expect(await refusal(await upload(author, photo("image/jpeg", MAX_IMAGE_BYTES + 1)))).toEqual({
      status: 413,
      ...REJECTED,
    })
    expect((await upload(author, photo("image/jpeg", MAX_IMAGE_BYTES))).status).toBe(204)

    expect(await files()).toHaveLength(1)
    expect(await imageOf()).toBeTruthy()
  })

  it("accepts photos only from active members, for their own recipes", async () => {
    const { t, upload, files, quotaRows, recipeId } = await setup()

    for (const [identity, status, expected] of [
      [null, 401, "UNAUTHENTICATED"],
      [unknown, 403, "NOT_REGISTERED"],
      [pending, 403, "ACCOUNT_PENDING"],
      [disabled, 403, "ACCOUNT_DISABLED"],
      [other, 404, "NOT_FOUND"],
    ] as const) {
      expect(await refusal(await upload(identity))).toMatchObject({ status, code: expected })
      if (identity !== other) {
        const as = identity ? t.withIdentity(identity) : t
        expect(await code(as.mutation(api.images.removeRecipeImage, { recipeId }))).toBe(expected)
      }
    }
    expect(await code(t.withIdentity(other).mutation(api.images.removeRecipeImage, { recipeId }))).toBe("NOT_FOUND")
    expect(await refusal(await upload(author, photo(), "image/jpeg", { recipe: "not-an-id" }))).toMatchObject({
      status: 404,
      code: "NOT_FOUND",
    })
    // The internal steps check the caller too.
    const stored = await t.run((ctx) => ctx.storage.store(new Blob([photo()], { type: "image/jpeg" })))
    expect(
      await code(t.withIdentity(other).mutation(internal.images.attachUpload, { recipeId, storageId: stored })),
    ).toBe("NOT_FOUND")

    expect(await files()).toHaveLength(1)
    // Only the other member's attempt reached the quota (and was refused there, so nothing counted).
    expect(await quotaRows()).toBe(0)
  })

  it("answers the browser's CORS check", async () => {
    const { t } = await setup()

    const response = await t.fetch("/images/upload", { method: "OPTIONS" })

    expect(response.status).toBe(204)
    expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*")
    expect(response.headers.get("Access-Control-Allow-Headers")).toBe("Authorization, Content-Type")
    expect(response.headers.get("Access-Control-Allow-Methods")).toBe("POST, OPTIONS")
  })

  it("limits uploads per member per hour, and frees them an hour later", async () => {
    vi.useFakeTimers()
    const { t, upload, files } = await setup()
    const otherRecipe = await t.run(async (ctx) => {
      const { _id, _creationTime, ...copy } = (await ctx.db.query("recipes").first())!
      const owner = await ctx.db
        .query("users")
        .withIndex("by_token", (q) => q.eq("tokenIdentifier", other.tokenIdentifier))
        .unique()
      return await ctx.db.insert("recipes", { ...copy, ownerId: owner!._id, imageId: undefined })
    })

    for (let i = 0; i < UPLOAD_DEFAULTS.perUserPerHour; i++) expect((await upload(author)).status).toBe(204)
    expect(await refusal(await upload(author))).toEqual({
      status: 429,
      code: "UPLOAD_LIMIT",
      message: "Poslali ste najviše fotografija za jedan sat (20). Pokušajte kasnije.",
    })
    // Another member has a quota of their own.
    expect((await upload(other, photo(), "image/jpeg", { recipe: otherRecipe })).status).toBe(204)
    // Each upload replaced the previous photo: one file per recipe is left.
    expect(await files()).toHaveLength(2)

    vi.advanceTimersByTime(HOUR_MS + 1)
    expect((await upload(author)).status).toBe(204)
  })

  it("limits uploads per member per day", async () => {
    vi.useFakeTimers()
    const { upload } = await setup()

    for (let used = 0; used < UPLOAD_DEFAULTS.perUserPerDay; used += UPLOAD_DEFAULTS.perUserPerHour) {
      for (let i = 0; i < UPLOAD_DEFAULTS.perUserPerHour; i++) await upload(author)
      vi.advanceTimersByTime(HOUR_MS + 1)
    }

    expect(await refusal(await upload(author))).toEqual({
      status: 429,
      code: "UPLOAD_LIMIT",
      message: "Poslali ste najviše fotografija za jedan dan (60). Pokušajte sutra.",
    })
  })

  it("limits uploads for the whole family per day", async () => {
    const { t, upload, files } = await setup()
    await t.run(async (ctx) => {
      const someone = (await ctx.db.query("users").first())!._id
      for (let i = 0; i < UPLOAD_DEFAULTS.globalPerDay; i++)
        await ctx.db.insert("imageUploads", { userId: someone, at: Date.now() - 2 * HOUR_MS })
    })

    expect(await refusal(await upload(author))).toEqual({
      status: 429,
      code: "UPLOAD_LIMIT",
      message: "Dnevni broj fotografija za celu porodicu je potrošen. Pokušajte sutra.",
    })
    expect(await files()).toHaveLength(0)
  })

  it("counts refused files against the quota, so retrying them is limited too", async () => {
    vi.stubEnv("IMAGE_UPLOADS_PER_USER_PER_HOUR", "2")
    const { upload } = await setup()

    expect((await upload(author, photo("image/png"), "image/jpeg")).status).toBe(415)
    expect((await upload(author, photo("image/jpeg", MAX_IMAGE_BYTES + 1))).status).toBe(413)

    expect(await refusal(await upload(author))).toMatchObject({ status: 429, code: "UPLOAD_LIMIT" })
  })

  it("forgets upload quota rows after two days", async () => {
    vi.useFakeTimers()
    const { t, upload, quotaRows } = await setup()
    await upload(author)
    vi.advanceTimersByTime(HOUR_MS)
    await upload(author)

    vi.advanceTimersByTime(47 * HOUR_MS + 1)

    expect(await t.mutation(internal.images.forgetOldUploads, {})).toBe(1)
    expect(await quotaRows()).toBe(1)
  })

  it("forgets a backlog of quota rows larger than one run", async () => {
    vi.useFakeTimers()
    const { t, quotaRows } = await setup()
    await t.run(async (ctx) => {
      const someone = (await ctx.db.query("users").first())!._id
      for (let i = 0; i < 2500; i++)
        await ctx.db.insert("imageUploads", { userId: someone, at: Date.now() - 3 * 24 * HOUR_MS })
      await ctx.db.insert("imageUploads", { userId: someone, at: Date.now() })
    })

    // One run deletes a batch of 1000 and schedules the next.
    expect(await t.mutation(internal.images.forgetOldUploads, {})).toBe(1000)
    await t.finishAllScheduledFunctions(vi.runAllTimers)

    expect(await quotaRows()).toBe(1)
  })

  it("deletes the photo together with its recipe", async () => {
    const { t, recipeId, upload, files } = await setup()
    await upload(author)

    await t.withIdentity(author).mutation(api.recipes.remove, { id: recipeId })

    expect(await files()).toHaveLength(0)
  })
})

describe("cleanup of unattached files", () => {
  afterEach(() => vi.useRealTimers())

  it("deletes only files that stayed unattached for a day", async () => {
    vi.useFakeTimers()
    const { t, upload, store, exists, imageOf } = await setup()
    await upload(author)
    const attached = (await imageOf())!
    const abandoned = await store()

    expect(await t.mutation(internal.images.cleanupOrphans, {})).toBe(0)

    vi.advanceTimersByTime(25 * HOUR_MS)
    const fresh = await store()

    expect(await t.mutation(internal.images.cleanupOrphans, {})).toBe(1)
    expect([await exists(attached), await exists(abandoned), await exists(fresh)]).toEqual([true, false, true])
  })

  it("works through a large backlog page by page, keeping attached photos", async () => {
    vi.useFakeTimers()
    const { t, recipeId, upload, store, exists, imageOf } = await setup()
    const abandoned: Id<"_storage">[] = []
    for (let i = 0; i < 120; i++) abandoned.push(await store())
    await upload(author)
    const attached = (await imageOf())!
    for (let i = 0; i < 130; i++) abandoned.push(await store())
    vi.advanceTimersByTime(25 * HOUR_MS)
    const fresh = await store()

    // One run checks one page of ten files and schedules the next.
    expect(await t.mutation(internal.images.cleanupOrphans, {})).toBe(10)
    await t.finishAllScheduledFunctions(vi.runAllTimers)

    expect((await Promise.all(abandoned.map(exists))).filter(Boolean)).toHaveLength(0)
    expect([await exists(attached), await exists(fresh)]).toEqual([true, true])
    expect((await t.withIdentity(author).query(api.recipes.get, { id: recipeId })).hasUploadedImage).toBe(true)
  })

  it("keeps the photos of many recipes and still reaches the files behind them", async () => {
    vi.useFakeTimers()
    const { t, recipeId, store, exists } = await setup()
    const photos = await t.run(async (ctx) => {
      const { _id, _creationTime, ...copy } = (await ctx.db.get(recipeId))!
      const ids: Id<"_storage">[] = []
      for (let i = 0; i < 300; i++) {
        const id = await ctx.storage.store(new Blob([photo()], { type: "image/jpeg" }))
        await ctx.db.insert("recipes", { ...copy, imageId: id })
        ids.push(id)
      }
      return ids
    })
    vi.advanceTimersByTime(HOUR_MS)
    const abandoned = await store()
    vi.advanceTimersByTime(25 * HOUR_MS)

    await t.mutation(internal.images.cleanupOrphans, {})
    await t.finishAllScheduledFunctions(vi.runAllTimers)

    expect((await Promise.all(photos.map(exists))).every(Boolean)).toBe(true)
    expect(await exists(abandoned)).toBe(false)
  })

  it("gives the demo recipes their bundled photos, also when they were seeded earlier", async () => {
    const { t } = await setup()
    await t.run(async (ctx) => {
      for (const recipe of await ctx.db.query("recipes").collect())
        if (recipe.title === "Prebranac iz rerne") await ctx.db.patch(recipe._id, { imageUrl: null })
    })

    await t.mutation(internal.seed.run, {})

    const [prebranac] = (await t.withIdentity(author).query(api.recipes.list, { q: "prebranac" })).items
    expect(prebranac.imageUrl).toBe("demo-images/prebranac.jpg")
  })
})
