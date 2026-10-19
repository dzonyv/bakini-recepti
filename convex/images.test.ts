import { convexTest } from "convex-test"
import { ConvexError } from "convex/values"
import { afterEach, describe, expect, it, vi } from "vitest"

import { api, internal } from "./_generated/api"
import { isAcceptedImage, MAX_IMAGE_BYTES } from "./images"
import type { Id } from "./_generated/dataModel"
import schema from "./schema"
import { modules } from "./test.setup"

const author = { tokenIdentifier: "clerk|author" }
const other = { tokenIdentifier: "clerk|other" }

async function setup() {
  const t = convexTest(schema, modules)
  await t.mutation(internal.seed.run, {})
  await t.run(async (ctx) => {
    for (const [token, name] of [
      [author.tokenIdentifier, "Autor"],
      [other.tokenIdentifier, "Drugi"],
    ])
      await ctx.db.insert("users", {
        tokenIdentifier: token,
        email: `${name}@example.test`,
        displayName: name,
        role: "USER",
        status: "ACTIVE",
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
  return { t, recipeId, store, exists }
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

  it("rejects an oversized upload, which the daily cleanup then removes", async () => {
    vi.useFakeTimers()
    const { t, recipeId, store, exists } = await setup()
    const huge = await store("image/jpeg", MAX_IMAGE_BYTES + 1)

    expect(await code(t.withIdentity(author).mutation(api.images.setRecipeImage, { recipeId, storageId: huge }))).toBe(
      "VALIDATION_FAILED",
    )
    expect((await t.withIdentity(author).query(api.recipes.get, { id: recipeId })).hasUploadedImage).toBe(false)

    vi.advanceTimersByTime(25 * 60 * 60 * 1000)
    await t.mutation(internal.images.cleanupOrphans, {})
    expect(await exists(huge)).toBe(false)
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
