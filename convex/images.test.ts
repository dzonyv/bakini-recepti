import { convexTest } from "convex-test"
import { ConvexError } from "convex/values"
import { afterEach, describe, expect, it, vi } from "vitest"

import { api, internal } from "./_generated/api"
import { isAcceptedImage, MAX_IMAGE_BYTES, UPLOAD_DEFAULTS } from "./images"
import type { Id } from "./_generated/dataModel"
import schema from "./schema"
import { modules } from "./test.setup"

const author = { tokenIdentifier: "clerk|author" }
const other = { tokenIdentifier: "clerk|other" }
const pending = { tokenIdentifier: "clerk|pending" }
const disabled = { tokenIdentifier: "clerk|disabled" }
const unknown = { tokenIdentifier: "clerk|unknown" }

const HOUR_MS = 60 * 60 * 1000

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
  const store = (type: string, bytes = 10) =>
    t.run((ctx) => ctx.storage.store(new Blob([new Uint8Array(bytes)], { type })))
  const exists = (id: Id<"_storage">) => t.run(async (ctx) => (await ctx.db.system.get(id)) !== null)
  const quotaRows = () => t.run(async (ctx) => (await ctx.db.query("imageUploads").collect()).length)
  return { t, recipeId, store, exists, quotaRows }
}

async function code(promise: Promise<unknown>) {
  try {
    await promise
  } catch (error) {
    return error instanceof ConvexError ? (error.data as { code: string }).code : String(error)
  }
  return "no error"
}

describe("recipe images", () => {
  afterEach(() => vi.useRealTimers())

  it("attaches, replaces and removes a photo, deleting files that are no longer used", async () => {
    const { t, recipeId, store, exists } = await setup()
    const as = t.withIdentity(author)

    const first = await store("image/jpeg")
    await as.mutation(api.images.setRecipeImage, { recipeId, storageId: first })
    const detail = await as.query(api.recipes.get, { id: recipeId })
    expect(detail.imageUrl).toMatch(/^https?:\/\//)
    expect(detail).toMatchObject({ hasUploadedImage: true, externalImageUrl: null })
    expect((await as.query(api.recipes.list, { q: "sarma" })).items[0].imageUrl).toBe(detail.imageUrl)

    const second = await store("image/webp")
    await as.mutation(api.images.setRecipeImage, { recipeId, storageId: second })
    expect(await exists(first)).toBe(false)

    await as.mutation(api.images.removeRecipeImage, { recipeId })
    expect(await exists(second)).toBe(false)
    expect(await as.query(api.recipes.get, { id: recipeId })).toMatchObject({ imageUrl: null, hasUploadedImage: false })
  })

  it("keeps the photo when the recipe text is edited", async () => {
    const { t, recipeId, store } = await setup()
    const as = t.withIdentity(author)
    await as.mutation(api.images.setRecipeImage, { recipeId, storageId: await store("image/png") })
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

  it("accepts only image types within the size limit", () => {
    expect(isAcceptedImage("image/jpeg", 1000)).toBe(true)
    expect(isAcceptedImage("image/webp", MAX_IMAGE_BYTES)).toBe(true)
    expect(isAcceptedImage("application/pdf", 1000)).toBe(false)
    expect(isAcceptedImage("image/svg+xml", 1000)).toBe(false)
    expect(isAcceptedImage("image/png", MAX_IMAGE_BYTES + 1)).toBe(false)
    expect(isAcceptedImage("image/png", 0)).toBe(false)
  })

  it("rejects an oversized upload and deletes it at once", async () => {
    const { t, recipeId, store, exists } = await setup()
    const huge = await store("image/jpeg", MAX_IMAGE_BYTES + 1)

    expect(await t.withIdentity(author).mutation(api.images.setRecipeImage, { recipeId, storageId: huge })).toEqual({
      code: "VALIDATION_FAILED",
      message: "Slika mora biti JPEG, PNG ili WebP do 5 MB.",
    })

    expect(await exists(huge)).toBe(false)
    expect((await t.withIdentity(author).query(api.recipes.get, { id: recipeId })).hasUploadedImage).toBe(false)
  })

  it("keeps the current photo when a replacement is rejected", async () => {
    const { t, recipeId, store, exists } = await setup()
    const as = t.withIdentity(author)
    const photo = await store("image/jpeg")
    await as.mutation(api.images.setRecipeImage, { recipeId, storageId: photo })
    const empty = await store("image/jpeg", 0)

    expect(await as.mutation(api.images.setRecipeImage, { recipeId, storageId: empty })).toMatchObject({
      code: "VALIDATION_FAILED",
    })

    expect([await exists(photo), await exists(empty)]).toEqual([true, false])
    expect((await as.query(api.recipes.get, { id: recipeId })).hasUploadedImage).toBe(true)
  })

  it("does not let a stranger delete an upload by attaching it to a recipe they do not own", async () => {
    const { t, recipeId, store, exists } = await setup()
    const huge = await store("image/jpeg", MAX_IMAGE_BYTES + 1)

    expect(await code(t.withIdentity(other).mutation(api.images.setRecipeImage, { recipeId, storageId: huge }))).toBe(
      "NOT_FOUND",
    )

    expect(await exists(huge)).toBe(true)
  })

  it("lets only the author change the photo and requires sign-in for uploads", async () => {
    const { t, recipeId, store } = await setup()
    const photo = await store("image/jpeg")

    expect(await code(t.withIdentity(other).mutation(api.images.setRecipeImage, { recipeId, storageId: photo }))).toBe(
      "NOT_FOUND",
    )
    expect(await code(t.withIdentity(other).mutation(api.images.removeRecipeImage, { recipeId }))).toBe("NOT_FOUND")
    expect(await code(t.mutation(api.images.generateUploadUrl, {}))).toBe("UNAUTHENTICATED")
  })

  it("hands out upload URLs only to active members and counts only those", async () => {
    const { t, recipeId, store, quotaRows } = await setup()
    const photo = await store("image/jpeg")

    expect(await t.withIdentity(author).mutation(api.images.generateUploadUrl, {})).toMatch(/^https?:\/\//)
    for (const [identity, expected] of [
      [null, "UNAUTHENTICATED"],
      [unknown, "NOT_REGISTERED"],
      [pending, "ACCOUNT_PENDING"],
      [disabled, "ACCOUNT_DISABLED"],
    ] as const) {
      const as = identity ? t.withIdentity(identity) : t
      expect(await code(as.mutation(api.images.generateUploadUrl, {}))).toBe(expected)
      expect(await code(as.mutation(api.images.setRecipeImage, { recipeId, storageId: photo }))).toBe(expected)
      expect(await code(as.mutation(api.images.removeRecipeImage, { recipeId }))).toBe(expected)
    }

    expect(await quotaRows()).toBe(1)
  })

  it("limits upload URLs per member per hour, and frees them an hour later", async () => {
    vi.useFakeTimers()
    const { t } = await setup()
    const ask = (identity: { tokenIdentifier: string }) =>
      t.withIdentity(identity).mutation(api.images.generateUploadUrl, {})

    for (let i = 0; i < UPLOAD_DEFAULTS.perUserPerHour; i++) await ask(author)
    const refused = await code(ask(author))
    expect(refused).toBe("UPLOAD_LIMIT")
    await expect(ask(author)).rejects.toMatchObject({
      data: { message: "Poslali ste najviše fotografija za jedan sat (20). Pokušajte kasnije." },
    })
    // Another member has a quota of their own.
    expect(await ask(other)).toMatch(/^https?:\/\//)

    vi.advanceTimersByTime(HOUR_MS + 1)
    expect(await ask(author)).toMatch(/^https?:\/\//)
  })

  it("limits upload URLs per member per day", async () => {
    vi.useFakeTimers()
    const { t } = await setup()
    const ask = () => t.withIdentity(author).mutation(api.images.generateUploadUrl, {})

    for (let used = 0; used < UPLOAD_DEFAULTS.perUserPerDay; used += UPLOAD_DEFAULTS.perUserPerHour) {
      for (let i = 0; i < UPLOAD_DEFAULTS.perUserPerHour; i++) await ask()
      vi.advanceTimersByTime(HOUR_MS + 1)
    }

    await expect(ask()).rejects.toMatchObject({
      data: { code: "UPLOAD_LIMIT", message: "Poslali ste najviše fotografija za jedan dan (60). Pokušajte sutra." },
    })
  })

  it("limits upload URLs for the whole family per day", async () => {
    const { t } = await setup()
    const authorId = await t.run(
      async (ctx) =>
        (await ctx.db
          .query("users")
          .withIndex("by_token", (q) => q.eq("tokenIdentifier", author.tokenIdentifier))
          .unique())!._id,
    )
    await t.run(async (ctx) => {
      for (let i = 0; i < UPLOAD_DEFAULTS.globalPerDay; i++)
        await ctx.db.insert("imageUploads", { userId: authorId, at: Date.now() - 2 * HOUR_MS })
    })

    await expect(t.withIdentity(other).mutation(api.images.generateUploadUrl, {})).rejects.toMatchObject({
      data: { code: "UPLOAD_LIMIT", message: "Dnevni broj fotografija za celu porodicu je potrošen. Pokušajte sutra." },
    })
  })

  it("takes the upload limits from the environment when set", async () => {
    vi.stubEnv("IMAGE_UPLOADS_PER_USER_PER_HOUR", "2")
    try {
      const { t } = await setup()
      const ask = () => t.withIdentity(author).mutation(api.images.generateUploadUrl, {})
      await ask()
      await ask()

      expect(await code(ask())).toBe("UPLOAD_LIMIT")
    } finally {
      vi.unstubAllEnvs()
    }
  })

  it("forgets upload quota rows after two days", async () => {
    vi.useFakeTimers()
    const { t, quotaRows } = await setup()
    await t.withIdentity(author).mutation(api.images.generateUploadUrl, {})
    vi.advanceTimersByTime(HOUR_MS)
    await t.withIdentity(author).mutation(api.images.generateUploadUrl, {})

    vi.advanceTimersByTime(47 * HOUR_MS + 1)

    expect(await t.mutation(internal.images.forgetOldUploads, {})).toBe(1)
    expect(await quotaRows()).toBe(1)
  })

  it("refuses another recipe's photo, so removing it here cannot delete it there", async () => {
    const { t, recipeId, store, exists } = await setup()
    const photo = await store("image/jpeg")
    await t.withIdentity(author).mutation(api.images.setRecipeImage, { recipeId, storageId: photo })
    const otherRecipe = await t.run(async (ctx) => {
      const recipe = (await ctx.db.get(recipeId))!
      const { _id, _creationTime, ...copy } = recipe
      return await ctx.db.insert("recipes", {
        ...copy,
        imageId: undefined,
        ownerId: (await ctx.db
          .query("users")
          .withIndex("by_token", (q) => q.eq("tokenIdentifier", other.tokenIdentifier))
          .unique())!._id,
      })
    })

    expect(
      await code(
        t.withIdentity(other).mutation(api.images.setRecipeImage, { recipeId: otherRecipe, storageId: photo }),
      ),
    ).toBe("NOT_FOUND")
    await t.withIdentity(other).mutation(api.images.removeRecipeImage, { recipeId: otherRecipe })

    expect(await exists(photo)).toBe(true)
    // Attaching the same photo to its own recipe again stays allowed.
    await t.withIdentity(author).mutation(api.images.setRecipeImage, { recipeId, storageId: photo })
  })

  it("deletes the photo together with its recipe", async () => {
    const { t, recipeId, store, exists } = await setup()
    const photo = await store("image/jpeg")
    await t.withIdentity(author).mutation(api.images.setRecipeImage, { recipeId, storageId: photo })

    await t.withIdentity(author).mutation(api.recipes.remove, { id: recipeId })

    expect(await exists(photo)).toBe(false)
  })

  it("cleans up only uploads that stayed unattached for a day", async () => {
    vi.useFakeTimers()
    const { t, recipeId, store, exists } = await setup()
    const attached = await store("image/jpeg")
    await t.withIdentity(author).mutation(api.images.setRecipeImage, { recipeId, storageId: attached })
    const abandoned = await store("image/jpeg")

    expect(await t.mutation(internal.images.cleanupOrphans, {})).toBe(0)

    vi.advanceTimersByTime(25 * 60 * 60 * 1000)
    const fresh = await store("image/jpeg")

    expect(await t.mutation(internal.images.cleanupOrphans, {})).toBe(1)
    expect([await exists(attached), await exists(abandoned), await exists(fresh)]).toEqual([true, false, true])
  })

  it("works through a large backlog page by page, keeping attached photos", async () => {
    vi.useFakeTimers()
    const { t, recipeId, store, exists } = await setup()
    const as = t.withIdentity(author)
    const abandoned: Id<"_storage">[] = []
    for (let i = 0; i < 120; i++) abandoned.push(await store("image/jpeg"))
    const attached = await store("image/jpeg")
    await as.mutation(api.images.setRecipeImage, { recipeId, storageId: attached })
    for (let i = 0; i < 130; i++) abandoned.push(await store("image/jpeg"))
    vi.advanceTimersByTime(25 * HOUR_MS)
    const fresh = await store("image/jpeg")

    // One run checks one page of files and schedules the next.
    expect(await t.mutation(internal.images.cleanupOrphans, {})).toBe(100)
    await t.finishAllScheduledFunctions(vi.runAllTimers)

    const left = await Promise.all(abandoned.map(exists))
    expect(left.filter(Boolean)).toHaveLength(0)
    expect([await exists(attached), await exists(fresh)]).toEqual([true, true])
    expect((await as.query(api.recipes.get, { id: recipeId })).hasUploadedImage).toBe(true)
  })

  it("keeps the photos of many recipes, finishing without deleting any", async () => {
    vi.useFakeTimers()
    const { t, recipeId, store, exists } = await setup()
    const photos = await t.run(async (ctx) => {
      const recipe = (await ctx.db.get(recipeId))!
      const { _id, _creationTime, ...copy } = recipe
      const ids: Id<"_storage">[] = []
      for (let i = 0; i < 150; i++) {
        const photo = await ctx.storage.store(new Blob([new Uint8Array(10)], { type: "image/jpeg" }))
        await ctx.db.insert("recipes", { ...copy, imageId: photo })
        ids.push(photo)
      }
      return ids
    })
    vi.advanceTimersByTime(25 * HOUR_MS)
    const abandoned = await store("image/jpeg")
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
