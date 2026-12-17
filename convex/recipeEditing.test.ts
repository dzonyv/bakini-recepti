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

describe("recipe origin", () => {
  const pending = { tokenIdentifier: "clerk|pending" }

  async function stored(t: Awaited<ReturnType<typeof setup>>["t"], id: Id<"recipes">) {
    return await t.run(async (ctx) => (await ctx.db.get(id))!)
  }

  it("saves whom the recipe comes from on one line and returns it with the recipe, list and cookbook", async () => {
    const { t, category, ingredient } = await setup()

    const id = await t.withIdentity(author).mutation(api.recipes.create, {
      recipe: { ...input(category, ingredient), origin: "  Tetka Vesna,\n  Čačak  " },
    })

    expect(await t.withIdentity(other).query(api.recipes.get, { id })).toMatchObject({
      origin: "Tetka Vesna, Čačak",
      ownerName: "Autor",
    })
    const [listed] = (await t.withIdentity(other).query(api.recipes.list, { q: "pileca" })).items
    expect(listed).toMatchObject({ id, origin: "Tetka Vesna, Čačak" })
    const [printed] = await t.withIdentity(other).query(api.recipes.cookbook, { ids: [id] })
    expect(printed).toMatchObject({ origin: "Tetka Vesna, Čačak", ownerName: "Autor" })
  })

  it("stores no origin when it is left out, empty or only spaces", async () => {
    const { t, category, ingredient } = await setup()

    for (const origin of [undefined, "", "   \n "]) {
      const id = await t.withIdentity(author).mutation(api.recipes.create, {
        recipe: { ...input(category, ingredient), origin },
      })
      expect((await t.withIdentity(author).query(api.recipes.get, { id })).origin).toBeNull()
      expect(await stored(t, id)).not.toHaveProperty("origin")
    }
    // Seeded recipes from before the field read the same way.
    const [demo] = (await t.withIdentity(author).query(api.recipes.list, { q: "prebranac" })).items
    expect(demo.origin).toBeNull()
  })

  it("changes and clears the origin on edit, and keeps it when an older app version leaves it out", async () => {
    const { t, category, ingredient } = await setup()
    const id = await t.withIdentity(author).mutation(api.recipes.create, {
      recipe: { ...input(category, ingredient), origin: "Baka Mila" },
    })

    await t.withIdentity(author).mutation(api.recipes.update, {
      id,
      version: 0,
      recipe: { ...input(category, ingredient), origin: " Baka Mila, Valjevo " },
    })
    expect(await t.withIdentity(author).query(api.recipes.get, { id })).toMatchObject({
      origin: "Baka Mila, Valjevo",
      version: 1,
    })

    // No origin in the request: an app version from before the field must not erase it.
    await t.withIdentity(author).mutation(api.recipes.update, { id, version: 1, recipe: input(category, ingredient) })
    expect((await t.withIdentity(author).query(api.recipes.get, { id })).origin).toBe("Baka Mila, Valjevo")

    await t.withIdentity(author).mutation(api.recipes.update, {
      id,
      version: 2,
      recipe: { ...input(category, ingredient), origin: "  " },
    })
    expect((await t.withIdentity(author).query(api.recipes.get, { id })).origin).toBeNull()
    expect(await stored(t, id)).not.toHaveProperty("origin")
  })

  it("accepts 80 characters and rejects a longer origin without saving it", async () => {
    const { t, category, ingredient } = await setup()
    const id = await t.withIdentity(author).mutation(api.recipes.create, {
      recipe: { ...input(category, ingredient), origin: "č".repeat(80) },
    })
    expect((await t.withIdentity(author).query(api.recipes.get, { id })).origin).toHaveLength(80)

    const tooLong = { ...input(category, ingredient), origin: "x".repeat(81) }
    await expect(t.withIdentity(author).mutation(api.recipes.create, { recipe: tooLong })).rejects.toMatchObject({
      data: {
        code: "VALIDATION_FAILED",
        message: "Polje „Od koga je recept” može imati najviše 80 znakova.",
      },
    })
    expect(await code(t.withIdentity(author).mutation(api.recipes.update, { id, version: 0, recipe: tooLong }))).toBe(
      "VALIDATION_FAILED",
    )
    expect(await t.withIdentity(author).query(api.recipes.get, { id })).toMatchObject({ version: 0 })
    expect((await t.withIdentity(author).query(api.recipes.list, { q: "pileca" })).items).toHaveLength(1)
  })

  it("counts the origin toward the total text of a recipe", async () => {
    const { t, category, ingredient } = await setup()
    // "Pileća čorba" (12) and the unit "kom" (3) leave 19,985 characters for steps and origin.
    const steps = [...Array.from({ length: 9 }, () => "x".repeat(2000)), "x".repeat(1982)]
    const recipe = { ...input(category, ingredient), steps }

    await t.withIdentity(author).mutation(api.recipes.create, { recipe: { ...recipe, origin: "Bak" } })
    expect(
      await code(t.withIdentity(author).mutation(api.recipes.create, { recipe: { ...recipe, origin: "Baka" } })),
    ).toBe("VALIDATION_FAILED")
  })

  it("finds recipes by origin, ignoring case, diacritics and punctuation", async () => {
    const { t, category, ingredient } = await setup()
    const id = await t.withIdentity(author).mutation(api.recipes.create, {
      recipe: { ...input(category, ingredient), title: "Gibanica", origin: "Tetka Vesna, Čačak" },
    })

    for (const q of ["cacak", "TETKA vesna", "Čačak", "vesna cacak", "Vesna,Čačak"]) {
      const { items } = await t.withIdentity(other).query(api.recipes.list, { q })
      expect(items.map((item) => item.id)).toEqual([id])
    }
  })

  it("filters by a symbol or punctuation alone instead of returning every recipe", async () => {
    const { t, category, ingredient } = await setup()
    const id = await t.withIdentity(author).mutation(api.recipes.create, {
      recipe: { ...input(category, ingredient), title: "Limunada 🍋" },
    })
    const search = async (q: string) => (await t.withIdentity(other).query(api.recipes.list, { q })).items

    expect((await search("")).length).toBeGreaterThan(1)
    expect((await search("🍋")).map((item) => item.id)).toEqual([id])
    expect(await search("🍓")).toEqual([])
    expect(await search(",")).toEqual([])
  })

  it("lets only an active author set the origin", async () => {
    const { t, category, ingredient } = await setup()
    await t.run(async (ctx) => {
      await ctx.db.insert("users", {
        tokenIdentifier: pending.tokenIdentifier,
        email: "pending@example.test",
        displayName: "Na čekanju",
        role: "USER",
        status: "PENDING",
      })
    })
    const id = await t.withIdentity(author).mutation(api.recipes.create, {
      recipe: { ...input(category, ingredient), origin: "Baka Mila" },
    })
    const recipe = { ...input(category, ingredient), origin: "Neko drugi" }

    expect(await code(t.withIdentity(other).mutation(api.recipes.update, { id, version: 0, recipe }))).toBe("NOT_FOUND")
    expect(await code(t.withIdentity(pending).mutation(api.recipes.update, { id, version: 0, recipe }))).toBe(
      "ACCOUNT_PENDING",
    )
    expect(await code(t.mutation(api.recipes.update, { id, version: 0, recipe }))).toBe("UNAUTHENTICATED")
    expect(await code(t.mutation(api.recipes.create, { recipe }))).toBe("UNAUTHENTICATED")
    expect(
      await code(t.withIdentity({ tokenIdentifier: "clerk|stranger" }).mutation(api.recipes.create, { recipe })),
    ).toBe("NOT_REGISTERED")
    expect(await code(t.withIdentity(pending).mutation(api.recipes.create, { recipe }))).toBe("ACCOUNT_PENDING")

    expect(await t.withIdentity(author).query(api.recipes.get, { id })).toMatchObject({
      origin: "Baka Mila",
      version: 0,
    })
  })
})
