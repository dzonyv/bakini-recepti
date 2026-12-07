import { convexTest } from "convex-test"
import { ConvexError } from "convex/values"
import { describe, expect, it } from "vitest"

import { api, internal } from "./_generated/api"
import type { Id } from "./_generated/dataModel"
import schema from "./schema"
import { modules } from "./test.setup"

// A member's own server: loading a picture from it reveals who opened the recipe and when.
const TRACKER = "https://tracker.example.test/pixel.jpg"

const author = { tokenIdentifier: "clerk|author" }
const other = { tokenIdentifier: "clerk|other" }
const pending = { tokenIdentifier: "clerk|pending" }
const unknown = { tokenIdentifier: "clerk|unknown" }

async function setup() {
  const t = convexTest(schema, modules)
  await t.mutation(internal.seed.run, {})
  const ids = await t.run(async (ctx) => {
    for (const [token, name, status] of [
      [author.tokenIdentifier, "Autor", "ACTIVE"],
      [other.tokenIdentifier, "Drugi", "ACTIVE"],
      [pending.tokenIdentifier, "Novi", "PENDING"],
    ] as const)
      await ctx.db.insert("users", {
        tokenIdentifier: token,
        email: `${name}@example.test`,
        displayName: name,
        role: "USER",
        status,
      })
    const category = (await ctx.db
      .query("categories")
      .withIndex("by_slug", (q) => q.eq("slug", "supe-i-corbe"))
      .unique())!
    const ingredient = (await ctx.db
      .query("ingredients")
      .withIndex("by_normalized_name", (q) => q.eq("normalizedName", "sargarepa"))
      .unique())!
    return { category: category._id, ingredient: ingredient._id }
  })
  return { t, ...ids }
}

function input(category: Id<"categories">, ingredient: Id<"ingredients">, imageUrl: string | null = null) {
  return {
    title: "Pileća čorba",
    description: null,
    categoryId: category,
    prepTimeMinutes: 60,
    servings: 4,
    difficulty: "EASY" as const,
    imageUrl,
    ingredients: [{ ingredientId: ingredient, quantity: 2, unit: "kom", note: null }],
    steps: ["Skuvati supu."],
  }
}

async function code(promise: Promise<unknown>) {
  try {
    await promise
  } catch (error) {
    return error instanceof ConvexError ? (error.data as { code: string }).code : String(error)
  }
  return "no error"
}

/** A recipe of the author whose stored address was written before the server refused them. */
async function recipeWithStoredAddress(
  t: Awaited<ReturnType<typeof setup>>["t"],
  category: Id<"categories">,
  ingredient: Id<"ingredients">,
  address: string,
) {
  const id = await t.withIdentity(author).mutation(api.recipes.create, { recipe: input(category, ingredient) })
  await t.run(async (ctx) => ctx.db.patch(id, { imageUrl: address }))
  return id
}

describe("recipe image address", () => {
  it("creates a recipe without an address", async () => {
    const { t, category, ingredient } = await setup()

    const id = await t.withIdentity(author).mutation(api.recipes.create, { recipe: input(category, ingredient) })

    expect(await t.run(async (ctx) => (await ctx.db.get(id))?.imageUrl)).toBeNull()
  })

  it("refuses any new address on create, with a Serbian message", async () => {
    const { t, category, ingredient } = await setup()
    const as = t.withIdentity(author)

    for (const address of [TRACKER, "http://example.test/a.jpg", "demo-images/prebranac.jpg", "//example.test/a.jpg"])
      expect(await code(as.mutation(api.recipes.create, { recipe: input(category, ingredient, address) }))).toBe(
        "VALIDATION_FAILED",
      )
    await expect(as.mutation(api.recipes.create, { recipe: input(category, ingredient, TRACKER) })).rejects.toThrow(
      /Adresa slike se više ne može uneti/,
    )
    expect((await as.query(api.recipes.list, { q: "pileca" })).items).toHaveLength(0)
  })

  it("refuses a new address on update and keeps the stored one", async () => {
    const { t, category, ingredient } = await setup()
    const as = t.withIdentity(author)
    const id = await as.mutation(api.recipes.create, { recipe: input(category, ingredient) })

    expect(
      await code(as.mutation(api.recipes.update, { id, version: 0, recipe: input(category, ingredient, TRACKER) })),
    ).toBe("VALIDATION_FAILED")

    const stored = await t.run(async (ctx) => ctx.db.get(id))
    expect(stored).toMatchObject({ imageUrl: null, version: 0 })
  })

  it("refuses replacing a stored address with another one", async () => {
    const { t, category, ingredient } = await setup()
    const id = await recipeWithStoredAddress(t, category, ingredient, "https://old.example.test/a.jpg")

    expect(
      await code(
        t
          .withIdentity(author)
          .mutation(api.recipes.update, { id, version: 0, recipe: input(category, ingredient, TRACKER) }),
      ),
    ).toBe("VALIDATION_FAILED")
  })

  it("keeps an unchanged stored address and lets the owner remove it", async () => {
    const { t, category, ingredient } = await setup()
    const as = t.withIdentity(author)
    const address = "https://old.example.test/a.jpg"
    const id = await recipeWithStoredAddress(t, category, ingredient, address)

    // An older client may still send the stored address back unchanged.
    await as.mutation(api.recipes.update, {
      id,
      version: 0,
      recipe: { ...input(category, ingredient, address), title: "Pileća supa" },
    })
    expect(await t.run(async (ctx) => ctx.db.get(id))).toMatchObject({ title: "Pileća supa", imageUrl: address })

    await as.mutation(api.recipes.update, { id, version: 1, recipe: input(category, ingredient, null) })
    expect(await t.run(async (ctx) => ctx.db.get(id))).toMatchObject({ imageUrl: null, version: 2 })
  })

  it("never hands out a hidden address, so the next save from the form clears it", async () => {
    const { t, category, ingredient } = await setup()
    const id = await recipeWithStoredAddress(t, category, ingredient, TRACKER)

    expect(await t.withIdentity(other).query(api.recipes.get, { id })).toMatchObject({
      imageUrl: null,
      externalImageUrl: null,
    })
    const before = await t.withIdentity(author).query(api.recipes.get, { id })
    expect(before.externalImageUrl).toBeNull()

    // The edit form sends `externalImageUrl` back as the address.
    await t.withIdentity(author).mutation(api.recipes.update, {
      id,
      version: 0,
      recipe: input(category, ingredient, before.externalImageUrl),
    })
    expect(await t.run(async (ctx) => (await ctx.db.get(id))?.imageUrl)).toBeNull()
  })

  it("still hands the bundled demo photo back to the edit form", async () => {
    const { t, category, ingredient } = await setup()
    const id = await recipeWithStoredAddress(t, category, ingredient, "demo-images/prebranac.jpg")

    expect(await t.withIdentity(author).query(api.recipes.get, { id })).toMatchObject({
      imageUrl: "demo-images/prebranac.jpg",
      externalImageUrl: "demo-images/prebranac.jpg",
    })
  })

  it("never shows another site's picture, but still shows the bundled demo photos", async () => {
    const { t, category, ingredient } = await setup()
    const id = await recipeWithStoredAddress(t, category, ingredient, TRACKER)
    const viewer = t.withIdentity(other)

    expect((await viewer.query(api.recipes.get, { id })).imageUrl).toBeNull()
    expect((await viewer.query(api.recipes.list, { q: "pileca" })).items[0].imageUrl).toBeNull()
    expect((await viewer.query(api.recipes.cookbook, { ids: [id] }))[0].imageUrl).toBeNull()

    const demo = (await viewer.query(api.recipes.list, { q: "prebranac" })).items[0]
    expect(demo.imageUrl).toBe("demo-images/prebranac.jpg")
  })

  it("lets only the active owner change the address", async () => {
    const { t, category, ingredient } = await setup()
    const id = await t.withIdentity(author).mutation(api.recipes.create, { recipe: input(category, ingredient) })
    const update = (identity?: { tokenIdentifier: string }) =>
      code(
        (identity ? t.withIdentity(identity) : t).mutation(api.recipes.update, {
          id,
          version: 0,
          recipe: input(category, ingredient, null),
        }),
      )

    expect(await update()).toBe("UNAUTHENTICATED")
    expect(await update(unknown)).toBe("NOT_REGISTERED")
    expect(await update(pending)).toBe("ACCOUNT_PENDING")
    expect(await update(other)).toBe("NOT_FOUND")
    expect(await code(t.mutation(api.recipes.create, { recipe: input(category, ingredient, TRACKER) }))).toBe(
      "UNAUTHENTICATED",
    )
    expect(
      await code(
        t.withIdentity(pending).mutation(api.recipes.create, { recipe: input(category, ingredient, TRACKER) }),
      ),
    ).toBe("ACCOUNT_PENDING")
  })
})
