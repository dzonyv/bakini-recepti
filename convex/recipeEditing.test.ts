import { convexTest } from "convex-test"
import { ConvexError } from "convex/values"
import { describe, expect, it } from "vitest"

import { api, internal } from "./_generated/api"
import type { Id } from "./_generated/dataModel"
import schema from "./schema"
import { modules } from "./test.setup"

const author = { tokenIdentifier: "clerk|author" }
const other = { tokenIdentifier: "clerk|other" }

async function setup() {
  const t = convexTest(schema, modules)
  await t.mutation(internal.seed.run, {})
  const ids = await t.run(async (ctx) => {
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

function input(category: Id<"categories">, ingredient: Id<"ingredients">) {
  return {
    title: "  Pileća čorba  ",
    description: "  ",
    categoryId: category,
    prepTimeMinutes: 60,
    servings: 4,
    difficulty: "EASY" as const,
    imageUrl: null,
    ingredients: [{ ingredientId: ingredient, quantity: 2, unit: " kom ", note: null }],
    steps: ["  Skuvati supu.  "],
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

describe("recipe editing", () => {
  it("creates a trimmed recipe owned by the caller", async () => {
    const { t, category, ingredient } = await setup()

    const id = await t.withIdentity(author).mutation(api.recipes.create, { recipe: input(category, ingredient) })
    const detail = await t.withIdentity(author).query(api.recipes.get, { id })

    expect(detail).toMatchObject({
      title: "Pileća čorba",
      description: null,
      canEdit: true,
      version: 0,
      ownerName: "Autor",
    })
    expect(detail.ingredients[0]).toMatchObject({ name: "Šargarepa", quantity: 2, unit: "kom" })
    expect(detail.steps).toEqual([{ position: 1, instruction: "Skuvati supu." }])
    expect((await t.withIdentity(other).query(api.recipes.get, { id })).canEdit).toBe(false)
  })

  it("rejects invalid content without saving anything", async () => {
    const { t, category, ingredient } = await setup()
    const valid = input(category, ingredient)
    const cases = [
      { ...valid, title: "   " },
      { ...valid, title: "x".repeat(161) },
      { ...valid, prepTimeMinutes: 0 },
      { ...valid, servings: 1.5 },
      { ...valid, servings: 100 },
      { ...valid, ingredients: [] },
      { ...valid, ingredients: [{ ...valid.ingredients[0], quantity: 1.2345 }] },
      { ...valid, ingredients: [{ ...valid.ingredients[0], quantity: -1 }] },
      { ...valid, steps: ["ok", "  "] },
      { ...valid, imageUrl: "http://example.test/a.jpg" },
    ]
    for (const recipe of cases)
      expect(await code(t.withIdentity(author).mutation(api.recipes.create, { recipe }))).toBe("VALIDATION_FAILED")

    expect((await t.withIdentity(author).query(api.recipes.list, {})).items).toHaveLength(3)
  })

  it("accepts quantities with up to three decimals despite floating point", async () => {
    const { t, category, ingredient } = await setup()
    const valid = input(category, ingredient)

    for (const quantity of [1.001, 0.125, 2.675, 9999999.999]) {
      const id = await t.withIdentity(author).mutation(api.recipes.create, {
        recipe: { ...valid, ingredients: [{ ...valid.ingredients[0], quantity }] },
      })
      expect((await t.withIdentity(author).query(api.recipes.get, { id })).ingredients[0].quantity).toBe(quantity)
    }
    expect(
      await code(
        t.withIdentity(author).mutation(api.recipes.create, {
          recipe: { ...valid, ingredients: [{ ...valid.ingredients[0], quantity: 1.0005 }] },
        }),
      ),
    ).toBe("VALIDATION_FAILED")
  })

  it("lets a recipe saved with more than 99 servings keep them, but not raise them", async () => {
    const { t, category, ingredient } = await setup()
    const id = await t.withIdentity(author).mutation(api.recipes.create, { recipe: input(category, ingredient) })
    await t.run(async (ctx) => ctx.db.patch(id, { servings: 150 }))

    await t.withIdentity(author).mutation(api.recipes.update, {
      id,
      version: 0,
      recipe: { ...input(category, ingredient), servings: 150, title: "Čorba za slavu" },
    })
    expect(await t.withIdentity(author).query(api.recipes.get, { id })).toMatchObject({ servings: 150, version: 1 })

    expect(
      await code(
        t.withIdentity(author).mutation(api.recipes.update, {
          id,
          version: 1,
          recipe: { ...input(category, ingredient), servings: 151 },
        }),
      ),
    ).toBe("VALIDATION_FAILED")
    await t.withIdentity(author).mutation(api.recipes.update, {
      id,
      version: 1,
      recipe: { ...input(category, ingredient), servings: 99 },
    })
  })

  it("rejects an inactive category for new recipes but lets an edit keep it", async () => {
    const { t, category, ingredient } = await setup()
    const id = await t.withIdentity(author).mutation(api.recipes.create, { recipe: input(category, ingredient) })
    await t.run(async (ctx) => ctx.db.patch(category, { active: false }))

    expect(
      await code(t.withIdentity(author).mutation(api.recipes.create, { recipe: input(category, ingredient) })),
    ).toBe("VALIDATION_FAILED")
    await t.withIdentity(author).mutation(api.recipes.update, { id, version: 0, recipe: input(category, ingredient) })
  })

  it("updates with optimistic locking and refuses stale versions", async () => {
    const { t, category, ingredient } = await setup()
    const id = await t.withIdentity(author).mutation(api.recipes.create, { recipe: input(category, ingredient) })

    await t.withIdentity(author).mutation(api.recipes.update, {
      id,
      version: 0,
      recipe: { ...input(category, ingredient), title: "Čorba od povrća", steps: ["Jedan.", "Dva."] },
    })
    const updated = await t.withIdentity(author).query(api.recipes.get, { id })
    expect(updated).toMatchObject({ title: "Čorba od povrća", version: 1 })
    expect(updated.steps).toHaveLength(2)

    expect(
      await code(
        t.withIdentity(author).mutation(api.recipes.update, { id, version: 0, recipe: input(category, ingredient) }),
      ),
    ).toBe("VERSION_CONFLICT")
    expect((await t.withIdentity(author).query(api.recipes.get, { id })).title).toBe("Čorba od povrća")
  })

  it("lets only the author change or delete a recipe", async () => {
    const { t, category, ingredient } = await setup()
    const id = await t.withIdentity(author).mutation(api.recipes.create, { recipe: input(category, ingredient) })

    expect(
      await code(
        t.withIdentity(other).mutation(api.recipes.update, { id, version: 0, recipe: input(category, ingredient) }),
      ),
    ).toBe("NOT_FOUND")
    expect(await code(t.withIdentity(other).mutation(api.recipes.remove, { id }))).toBe("NOT_FOUND")
    expect(await code(t.mutation(api.recipes.remove, { id }))).toBe("UNAUTHENTICATED")

    await t.withIdentity(author).mutation(api.recipes.remove, { id })
    expect(await code(t.withIdentity(author).query(api.recipes.get, { id }))).toBe("NOT_FOUND")
  })

  it("never lets anyone edit the demo recipes", async () => {
    const { t, category, ingredient } = await setup()
    const [demo] = (await t.withIdentity(author).query(api.recipes.list, { q: "prebranac" })).items

    expect(await code(t.withIdentity(author).mutation(api.recipes.remove, { id: demo.id }))).toBe("NOT_FOUND")
    expect(
      await code(
        t
          .withIdentity(author)
          .mutation(api.recipes.update, { id: demo.id, version: 0, recipe: input(category, ingredient) }),
      ),
    ).toBe("NOT_FOUND")
  })

  it("lists the ingredient catalog alphabetically for signed-in members", async () => {
    const { t } = await setup()

    const catalog = await t.withIdentity(author).query(api.ingredients.list, {})

    expect(catalog).toHaveLength(32)
    expect(catalog[0].name).toBe("Aleva paprika")
    expect(await code(t.query(api.ingredients.list, {}))).toBe("UNAUTHENTICATED")
  })
})
