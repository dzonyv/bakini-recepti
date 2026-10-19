import { convexTest } from "convex-test"
import { ConvexError } from "convex/values"
import { describe, expect, it } from "vitest"

import { api, internal } from "./_generated/api"
import schema from "./schema"
import { modules } from "./test.setup"

const mira = { tokenIdentifier: "clerk|mira" }
const pera = { tokenIdentifier: "clerk|pera" }

// Seed: Prebranac (glavno jelo, EASY, 150 min), Pita sa jabukama (deserti, EASY, 65 min),
// Punjene paprike (glavno jelo, MEDIUM, 100 min), inserted in that order.
async function setup(status: "ACTIVE" | "PENDING" = "ACTIVE") {
  const t = convexTest(schema, modules)
  await t.mutation(internal.seed.run, {})
  await t.run(async (ctx) => {
    for (const [token, name] of [
      [mira.tokenIdentifier, "Mira"],
      [pera.tokenIdentifier, "Pera"],
    ])
      await ctx.db.insert("users", {
        tokenIdentifier: token,
        email: `${name}@example.test`,
        displayName: name,
        role: "USER",
        status,
      })
  })
  const ids = Object.fromEntries(
    (await t.run(async (ctx) => ctx.db.query("recipes").collect())).map((recipe) => [
      recipe.title.split(" ")[0],
      recipe._id,
    ]),
  )
  return { t, ids }
}

async function code(promise: Promise<unknown>) {
  try {
    await promise
  } catch (error) {
    return error instanceof ConvexError ? (error.data as { code: string }).code : String(error)
  }
  return "no error"
}

const titles = (page: { items: { title: string }[] }) => page.items.map((item) => item.title.split(" ")[0])

describe("favorites", () => {
  it("are private to each member, idempotent and shown on list and detail", async () => {
    const { t, ids } = await setup()

    await t.withIdentity(mira).mutation(api.favorites.set, { recipeId: ids.Pita, favorite: true })
    await t.withIdentity(mira).mutation(api.favorites.set, { recipeId: ids.Pita, favorite: true })

    expect(titles(await t.withIdentity(mira).query(api.recipes.list, { favoritesOnly: true }))).toEqual(["Pita"])
    expect((await t.withIdentity(mira).query(api.recipes.get, { id: ids.Pita })).isFavorite).toBe(true)
    expect((await t.withIdentity(pera).query(api.recipes.get, { id: ids.Pita })).isFavorite).toBe(false)
    expect((await t.withIdentity(pera).query(api.recipes.list, { favoritesOnly: true })).items).toEqual([])
    const all = await t.withIdentity(mira).query(api.recipes.list, {})
    expect(all.items.filter((item) => item.isFavorite).map((item) => item.id)).toEqual([ids.Pita])

    await t.withIdentity(mira).mutation(api.favorites.set, { recipeId: ids.Pita, favorite: false })
    await t.withIdentity(mira).mutation(api.favorites.set, { recipeId: ids.Pita, favorite: false })
    expect((await t.withIdentity(mira).query(api.recipes.list, { favoritesOnly: true })).items).toEqual([])
  })

  it("disappear with the recipe they point to", async () => {
    const { t } = await setup()
    const categoryId = await t.run(async (ctx) => (await ctx.db.query("categories").first())!._id)
    const ingredientId = await t.run(async (ctx) => (await ctx.db.query("ingredients").first())!._id)
    const id = await t.withIdentity(mira).mutation(api.recipes.create, {
      recipe: {
        title: "Kafa",
        description: null,
        categoryId,
        prepTimeMinutes: 5,
        servings: 1,
        difficulty: "EASY",
        imageUrl: null,
        ingredients: [{ ingredientId, quantity: null, unit: null, note: null }],
        steps: ["Skuvati."],
      },
    })
    await t.withIdentity(pera).mutation(api.favorites.set, { recipeId: id, favorite: true })

    await t.withIdentity(mira).mutation(api.recipes.remove, { id })

    expect(await t.run(async (ctx) => ctx.db.query("favorites").collect())).toEqual([])
  })

  it("require an approved account and an existing recipe", async () => {
    const { t, ids } = await setup()
    const pending = await setup("PENDING")
    await t.run(async (ctx) => ctx.db.delete(ids.Pita))

    expect(await code(t.withIdentity(mira).mutation(api.favorites.set, { recipeId: ids.Pita, favorite: true }))).toBe(
      "NOT_FOUND",
    )
    expect(await code(t.mutation(api.favorites.set, { recipeId: ids.Prebranac, favorite: true }))).toBe(
      "UNAUTHENTICATED",
    )
    expect(
      await code(
        pending.t.withIdentity(mira).mutation(api.favorites.set, { recipeId: pending.ids.Prebranac, favorite: true }),
      ),
    ).toBe("ACCOUNT_PENDING")
  })
})

describe("recipe filters and sorting", () => {
  it("filters by difficulty, preparation time and category together", async () => {
    const { t } = await setup()
    const list = (args: object) => t.withIdentity(mira).query(api.recipes.list, args)

    expect(titles(await list({ difficulty: "MEDIUM" }))).toEqual(["Punjene"])
    expect(titles(await list({ minPrepTime: 66, maxPrepTime: 150 }))).toEqual(["Punjene", "Prebranac"])
    expect(titles(await list({ maxPrepTime: 65 }))).toEqual(["Pita"])
    expect(titles(await list({ categorySlug: "glavno-jelo", difficulty: "EASY" }))).toEqual(["Prebranac"])
  })

  it("sorts by creation time, preparation time and title", async () => {
    const { t } = await setup()
    const sorted = async (sort: "newest" | "oldest" | "quickest" | "slowest" | "title", extra = {}) =>
      titles(await t.withIdentity(mira).query(api.recipes.list, { sort, ...extra }))

    expect(await sorted("newest")).toEqual(["Punjene", "Pita", "Prebranac"])
    expect(await sorted("oldest")).toEqual(["Prebranac", "Pita", "Punjene"])
    expect(await sorted("quickest")).toEqual(["Pita", "Punjene", "Prebranac"])
    expect(await sorted("slowest")).toEqual(["Prebranac", "Punjene", "Pita"])
    expect(await sorted("title")).toEqual(["Pita", "Prebranac", "Punjene"])
    expect(await sorted("quickest", { categorySlug: "glavno-jelo" })).toEqual(["Punjene", "Prebranac"])
  })

  it("pages a title sort and rejects invalid time ranges", async () => {
    const { t } = await setup()

    const page = await t.withIdentity(mira).query(api.recipes.list, { sort: "title", limit: 2 })
    expect(titles(page)).toEqual(["Pita", "Prebranac"])
    expect(page.hasMore).toBe(true)

    for (const args of [{ minPrepTime: 0 }, { maxPrepTime: 1.5 }, { minPrepTime: 100, maxPrepTime: 50 }])
      expect(await code(t.withIdentity(mira).query(api.recipes.list, args))).toBe("VALIDATION_FAILED")
  })
})
