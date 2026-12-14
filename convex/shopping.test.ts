import { convexTest } from "convex-test"
import { ConvexError } from "convex/values"
import { describe, expect, it } from "vitest"

import { api, internal } from "./_generated/api"
import type { Id } from "./_generated/dataModel"
import schema from "./schema"
import { modules } from "./test.setup"

const mira = { tokenIdentifier: "clerk|mira" }
const pera = { tokenIdentifier: "clerk|pera" }

// Seed: Prebranac (6 porcija; pasulj, crni luk, ulje, …), Pita sa jabukama and Punjene paprike
// (both also use crni luk or ulje), owned by the seed account.
async function setup(status: "ACTIVE" | "PENDING" = "ACTIVE") {
  const t = convexTest(schema, modules)
  await t.mutation(internal.seed.run, {})
  await t.run(async (ctx) => {
    await ctx.db.insert("users", {
      tokenIdentifier: mira.tokenIdentifier,
      email: "mira@example.test",
      displayName: "Mira",
      role: "USER",
      status,
    })
    await ctx.db.insert("users", {
      tokenIdentifier: pera.tokenIdentifier,
      email: "pera@example.test",
      displayName: "Pera",
      role: "USER",
      status: "ACTIVE",
    })
  })
  const recipes = await t.run(async (ctx) => ctx.db.query("recipes").collect())
  const recipe = (title: string) => recipes.find((item) => item.title.startsWith(title))!
  const ingredients = await t.run(async (ctx) => ctx.db.query("ingredients").collect())
  const ingredient = (key: string) => ingredients.find((item) => item.normalizedName === key)!._id
  return { t, recipe, ingredient }
}

async function code(promise: Promise<unknown>) {
  try {
    await promise
  } catch (error) {
    return error instanceof ConvexError ? (error.data as { code: string }).code : String(error)
  }
  return "no error"
}

describe("shopping list", () => {
  it("adds a recipe's ingredients for the chosen servings and skips the pantry", async () => {
    const { t, recipe, ingredient } = await setup()
    const prebranac = recipe("Prebranac")
    const as = t.withIdentity(mira)
    await as.mutation(api.pantry.set, { ingredientId: ingredient("so"), inPantry: true })

    const result = await as.mutation(api.shopping.addRecipe, {
      recipeId: prebranac._id,
      servings: prebranac.servings * 2,
    })

    const list = await as.query(api.shopping.list, {})
    const pasuljLine = prebranac.ingredients.find((line) => line.ingredientId === ingredient("pasulj"))!
    expect(list.find((item) => item.name === "Pasulj")).toMatchObject({
      quantity: pasuljLine.quantity! * 2,
      unit: pasuljLine.unit,
      recipes: [prebranac.title],
      checked: false,
    })
    expect(list.some((item) => item.name === "So")).toBe(false)
    expect(result.skipped).toEqual(["So"])
    expect(result.added).toBe(prebranac.ingredients.length - 1)
  })

  it("merges the same ingredient and unit, and keeps other units apart", async () => {
    const { t, recipe } = await setup()
    const as = t.withIdentity(mira)
    const prebranac = recipe("Prebranac")
    const paprike = recipe("Punjene paprike")

    await as.mutation(api.shopping.addRecipe, { recipeId: prebranac._id, servings: prebranac.servings })
    await as.mutation(api.shopping.addRecipe, { recipeId: prebranac._id, servings: prebranac.servings })
    await as.mutation(api.shopping.addRecipe, { recipeId: paprike._id, servings: paprike.servings })

    const list = await as.query(api.shopping.list, {})
    expect(list.filter((item) => item.name === "Pasulj")).toMatchObject([
      { quantity: 1000, unit: "g", recipes: [prebranac.title] },
    ])
    // 600 g from Prebranac twice; "1 glavica" from Punjene paprike stays its own line.
    expect(
      list.filter((item) => item.name === "Crni luk").map((item) => [item.quantity, item.unit, item.recipes]),
    ).toEqual([
      [1200, "g", [prebranac.title]],
      [1, "glavica", [paprike.title]],
    ])
  })

  it("adds up small amounts without rounding them away", async () => {
    const { t, recipe, ingredient } = await setup()
    const as = t.withIdentity(mira)
    const prebranac = recipe("Prebranac")
    await t.run(async (ctx) =>
      ctx.db.patch(prebranac._id, {
        ingredients: [{ ingredientId: ingredient("so"), quantity: 0.001, unit: "kg", note: null }],
      }),
    )

    await as.mutation(api.shopping.addRecipe, { recipeId: prebranac._id, servings: prebranac.servings })
    await as.mutation(api.shopping.addRecipe, { recipeId: prebranac._id, servings: prebranac.servings })
    expect((await as.query(api.shopping.list, {})).find((item) => item.name === "So")).toMatchObject({
      quantity: 0.002,
    })

    // Scaled down, a small amount keeps three decimals instead of becoming zero.
    for (const item of await as.query(api.shopping.list, {})) await as.mutation(api.shopping.remove, { id: item.id })
    await as.mutation(api.shopping.addRecipe, { recipeId: prebranac._id, servings: 1 })
    expect((await as.query(api.shopping.list, {})).find((item) => item.name === "So")!.quantity).toBe(0.001)
  })

  it("starts a new line once the old one is bought", async () => {
    const { t, recipe } = await setup()
    const as = t.withIdentity(mira)
    const prebranac = recipe("Prebranac")
    await as.mutation(api.shopping.addRecipe, { recipeId: prebranac._id, servings: prebranac.servings })
    const bought = (await as.query(api.shopping.list, {})).find((item) => item.name === "Pasulj")!
    await as.mutation(api.shopping.setChecked, { id: bought.id, checked: true })

    await as.mutation(api.shopping.addRecipe, { recipeId: prebranac._id, servings: 3 })

    expect(
      (await as.query(api.shopping.list, {}))
        .filter((item) => item.name === "Pasulj")
        .map((item) => [item.quantity, item.checked]),
    ).toEqual([
      [250, false],
      [500, true],
    ])
  })

  it("keeps hand-written lines, ticks them off and clears what was bought", async () => {
    const { t } = await setup()
    const as = t.withIdentity(mira)

    const hleb = await as.mutation(api.shopping.add, { name: "  Hleb " })
    await as.mutation(api.shopping.add, { name: "Mleko", quantity: 2, unit: "l" })
    await as.mutation(api.shopping.setChecked, { id: hleb, checked: true })

    expect((await as.query(api.shopping.list, {})).map((item) => [item.name, item.checked])).toEqual([
      ["Mleko", false],
      ["Hleb", true],
    ])
    expect(await as.mutation(api.shopping.clearChecked, {})).toBe(1)
    expect((await as.query(api.shopping.list, {})).map((item) => item.name)).toEqual(["Mleko"])
  })

  it("rejects invalid lines", async () => {
    const { t, recipe } = await setup()
    const as = t.withIdentity(mira)

    expect(await code(as.mutation(api.shopping.add, { name: " " }))).toBe("VALIDATION_FAILED")
    expect(await code(as.mutation(api.shopping.add, { name: "x".repeat(101) }))).toBe("VALIDATION_FAILED")
    expect(await code(as.mutation(api.shopping.add, { name: "Mleko", quantity: 0 }))).toBe("VALIDATION_FAILED")
    expect(await code(as.mutation(api.shopping.add, { name: "Mleko", unit: "x".repeat(21) }))).toBe("VALIDATION_FAILED")
    expect(await code(as.mutation(api.shopping.addRecipe, { recipeId: recipe("Prebranac")._id, servings: 0 }))).toBe(
      "VALIDATION_FAILED",
    )
  })

  it("is private to each member", async () => {
    const { t } = await setup()
    const id = await t.withIdentity(mira).mutation(api.shopping.add, { name: "Hleb" })

    expect(await t.withIdentity(pera).query(api.shopping.list, {})).toEqual([])
    expect(await code(t.withIdentity(pera).mutation(api.shopping.setChecked, { id, checked: true }))).toBe("NOT_FOUND")
    expect(await code(t.withIdentity(pera).mutation(api.shopping.remove, { id }))).toBe("NOT_FOUND")
    expect(await t.withIdentity(pera).mutation(api.shopping.clearChecked, {})).toBe(0)

    await t.withIdentity(mira).mutation(api.shopping.remove, { id })
    expect(await t.withIdentity(mira).query(api.shopping.list, {})).toEqual([])
  })

  it("is closed to anonymous, unknown and pending accounts", async () => {
    const { t } = await setup("PENDING")

    expect(await code(t.query(api.shopping.list, {}))).toBe("UNAUTHENTICATED")
    expect(
      await code(t.withIdentity({ tokenIdentifier: "clerk|x" }).mutation(api.shopping.add, { name: "Hleb" })),
    ).toBe("NOT_REGISTERED")
    expect(await code(t.withIdentity(mira).query(api.shopping.list, {}))).toBe("ACCOUNT_PENDING")
  })
})

describe("weekly menu", () => {
  const monday = "2026-10-19"

  it("plans recipes on days, ignores repeats and lists the week", async () => {
    const { t, recipe } = await setup()
    const as = t.withIdentity(mira)
    const prebranac = recipe("Prebranac")._id

    const first = await as.mutation(api.mealPlan.add, { day: monday, recipeId: prebranac })
    expect(await as.mutation(api.mealPlan.add, { day: monday, recipeId: prebranac })).toBe(first)
    await as.mutation(api.mealPlan.add, { day: "2026-10-25", recipeId: recipe("Pita")._id })
    await as.mutation(api.mealPlan.add, { day: "2026-10-26", recipeId: prebranac })

    const week = await as.query(api.mealPlan.week, { start: monday })
    expect(week.map((day) => day.day)).toEqual([
      "2026-10-19",
      "2026-10-20",
      "2026-10-21",
      "2026-10-22",
      "2026-10-23",
      "2026-10-24",
      "2026-10-25",
    ])
    expect(week[0].entries.map((entry) => entry.title)).toEqual([recipe("Prebranac").title])
    expect(week[6].entries).toHaveLength(1)
    expect(week.flatMap((day) => day.entries)).toHaveLength(2)
  })

  it("puts the whole week on the shopping list", async () => {
    const { t, recipe } = await setup()
    const as = t.withIdentity(mira)
    await as.mutation(api.mealPlan.add, { day: monday, recipeId: recipe("Prebranac")._id })
    await as.mutation(api.mealPlan.add, { day: "2026-10-21", recipeId: recipe("Pita")._id })

    const result = await as.mutation(api.mealPlan.addWeekToShopping, { start: monday })

    expect(result.recipes).toBe(2)
    expect((await as.query(api.shopping.list, {})).some((item) => item.recipes.includes(recipe("Pita").title))).toBe(
      true,
    )
  })

  it("validates days and limits a day to six recipes", async () => {
    const { t, recipe } = await setup()
    const as = t.withIdentity(mira)
    const prebranac = recipe("Prebranac")._id

    for (const day of ["2026-02-30", "19.10.2026", "1999-01-01"])
      expect(await code(as.mutation(api.mealPlan.add, { day, recipeId: prebranac }))).toBe("VALIDATION_FAILED")
    expect(await code(as.query(api.mealPlan.week, { start: "sutra" }))).toBe("VALIDATION_FAILED")

    const extra: Id<"recipes">[] = await t.run(async (ctx) => {
      const base = (await ctx.db.get(prebranac))!
      const { _id, _creationTime, ...copy } = base
      void _id
      void _creationTime
      return Promise.all(
        Array.from({ length: 6 }, (_, index) => ctx.db.insert("recipes", { ...copy, title: `Kopija ${index}` })),
      )
    })
    for (const id of extra.slice(0, 6)) await as.mutation(api.mealPlan.add, { day: monday, recipeId: id })
    expect(await code(as.mutation(api.mealPlan.add, { day: monday, recipeId: prebranac }))).toBe("CONFLICT")
  })

  it("is private, and a deleted recipe leaves every menu", async () => {
    const { t } = await setup()
    const own = await t.run(async (ctx) => {
      const base = (await ctx.db.query("recipes").first())!
      const me = await ctx.db
        .query("users")
        .withIndex("by_token", (q) => q.eq("tokenIdentifier", mira.tokenIdentifier))
        .unique()
      const { _id, _creationTime, ...copy } = base
      void _id
      void _creationTime
      return ctx.db.insert("recipes", { ...copy, ownerId: me!._id, title: "Mirin recept" })
    })
    const entry = await t.withIdentity(mira).mutation(api.mealPlan.add, { day: monday, recipeId: own })
    await t.withIdentity(pera).mutation(api.mealPlan.add, { day: monday, recipeId: own })

    expect(await code(t.withIdentity(pera).mutation(api.mealPlan.remove, { id: entry }))).toBe("NOT_FOUND")
    expect((await t.withIdentity(pera).query(api.mealPlan.week, { start: monday }))[0].entries).toHaveLength(1)

    await t.withIdentity(mira).mutation(api.recipes.remove, { id: own })
    expect((await t.withIdentity(mira).query(api.mealPlan.week, { start: monday }))[0].entries).toEqual([])
    expect((await t.withIdentity(pera).query(api.mealPlan.week, { start: monday }))[0].entries).toEqual([])
  })

  it("plans a recipe for chosen servings, or for its own when none are given", async () => {
    const { t, recipe } = await setup()
    const as = t.withIdentity(mira)
    const prebranac = recipe("Prebranac")
    const pita = recipe("Pita")

    const planned = await as.mutation(api.mealPlan.add, { day: monday, recipeId: prebranac._id, servings: 10 })
    await as.mutation(api.mealPlan.add, { day: monday, recipeId: pita._id })

    expect((await t.run(async (ctx) => ctx.db.get(planned)))!.servings).toBe(10)
    const entries = (await as.query(api.mealPlan.week, { start: monday }))[0].entries
    expect(entries.find((entry) => entry.recipeId === prebranac._id)!.servings).toBe(10)
    expect(entries.find((entry) => entry.recipeId === pita._id)!.servings).toBe(pita.servings)

    // Planning it again on the same day keeps one entry with the new servings; leaving them out keeps them.
    expect(await as.mutation(api.mealPlan.add, { day: monday, recipeId: prebranac._id, servings: 3 })).toBe(planned)
    expect(await as.mutation(api.mealPlan.add, { day: monday, recipeId: prebranac._id })).toBe(planned)
    expect((await t.run(async (ctx) => ctx.db.get(planned)))!.servings).toBe(3)
  })

  it("accepts whole servings from 1 to 99 only", async () => {
    const { t, recipe } = await setup()
    const as = t.withIdentity(mira)
    const prebranac = recipe("Prebranac")._id

    for (const servings of [0, 100, 2.5, -1])
      expect(await code(as.mutation(api.mealPlan.add, { day: monday, recipeId: prebranac, servings }))).toBe(
        "VALIDATION_FAILED",
      )
    expect((await as.query(api.mealPlan.week, { start: monday }))[0].entries).toEqual([])

    const entry = await as.mutation(api.mealPlan.add, { day: monday, recipeId: prebranac, servings: 1 })
    for (const servings of [0, 100, 2.5])
      expect(await code(as.mutation(api.mealPlan.setServings, { id: entry, servings }))).toBe("VALIDATION_FAILED")
    await as.mutation(api.mealPlan.setServings, { id: entry, servings: 99 })
    expect((await as.query(api.mealPlan.week, { start: monday }))[0].entries[0].servings).toBe(99)
  })

  it("changes the servings of the caller's own entry only", async () => {
    const { t, recipe } = await setup()
    const prebranac = recipe("Prebranac")._id
    const entry = await t.withIdentity(mira).mutation(api.mealPlan.add, { day: monday, recipeId: prebranac })

    await t.withIdentity(mira).mutation(api.mealPlan.setServings, { id: entry, servings: 8 })
    expect((await t.withIdentity(mira).query(api.mealPlan.week, { start: monday }))[0].entries[0].servings).toBe(8)

    expect(await code(t.withIdentity(pera).mutation(api.mealPlan.setServings, { id: entry, servings: 2 }))).toBe(
      "NOT_FOUND",
    )
    expect(await code(t.mutation(api.mealPlan.setServings, { id: entry, servings: 2 }))).toBe("UNAUTHENTICATED")
    expect(
      await code(
        t.withIdentity({ tokenIdentifier: "clerk|x" }).mutation(api.mealPlan.setServings, { id: entry, servings: 2 }),
      ),
    ).toBe("NOT_REGISTERED")
    await t.run(async (ctx) => {
      const pending = await ctx.db
        .query("users")
        .withIndex("by_token", (q) => q.eq("tokenIdentifier", pera.tokenIdentifier))
        .unique()
      await ctx.db.patch(pending!._id, { status: "PENDING" })
    })
    expect(await code(t.withIdentity(pera).mutation(api.mealPlan.setServings, { id: entry, servings: 2 }))).toBe(
      "ACCOUNT_PENDING",
    )
    expect((await t.run(async (ctx) => ctx.db.get(entry)))!.servings).toBe(8)

    await t.withIdentity(mira).mutation(api.mealPlan.remove, { id: entry })
    expect(await code(t.withIdentity(mira).mutation(api.mealPlan.setServings, { id: entry, servings: 2 }))).toBe(
      "NOT_FOUND",
    )
  })

  it("puts the week on the shopping list for the servings planned on each day", async () => {
    const { t, recipe, ingredient } = await setup()
    const as = t.withIdentity(mira)
    // 400 g of flour for 4 servings.
    const testo = await t.run(async (ctx) => {
      const { _id, _creationTime, ...copy } = recipe("Prebranac")
      void _id
      void _creationTime
      return ctx.db.insert("recipes", {
        ...copy,
        title: "Testo",
        servings: 4,
        ingredients: [{ ingredientId: ingredient("brasno"), quantity: 400, unit: "g", note: null }],
      })
    })
    await as.mutation(api.mealPlan.add, { day: monday, recipeId: testo, servings: 6 })

    await as.mutation(api.mealPlan.addWeekToShopping, { start: monday })

    expect((await as.query(api.shopping.list, {})).find((item) => item.name === "Brašno")).toMatchObject({
      quantity: 600,
      unit: "g",
    })
  })

  it("uses the recipe's own servings for an entry planned before servings were kept", async () => {
    const { t, recipe, ingredient } = await setup()
    const as = t.withIdentity(mira)
    const prebranac = recipe("Prebranac")
    await t.run(async (ctx) => {
      const me = await ctx.db
        .query("users")
        .withIndex("by_token", (q) => q.eq("tokenIdentifier", mira.tokenIdentifier))
        .unique()
      await ctx.db.insert("mealPlan", { userId: me!._id, day: monday, recipeId: prebranac._id })
    })

    expect((await as.query(api.mealPlan.week, { start: monday }))[0].entries[0].servings).toBe(prebranac.servings)
    await as.mutation(api.mealPlan.addWeekToShopping, { start: monday })

    const pasulj = prebranac.ingredients.find((line) => line.ingredientId === ingredient("pasulj"))!
    expect((await as.query(api.shopping.list, {})).find((item) => item.name === "Pasulj")!.quantity).toBe(
      pasulj.quantity,
    )
  })

  it("is closed to anonymous, unknown and pending accounts", async () => {
    const { t, recipe } = await setup("PENDING")
    const plan = { day: monday, recipeId: recipe("Prebranac")._id, servings: 6 }

    expect(await code(t.query(api.mealPlan.week, { start: monday }))).toBe("UNAUTHENTICATED")
    expect(await code(t.withIdentity({ tokenIdentifier: "clerk|x" }).query(api.mealPlan.week, { start: monday }))).toBe(
      "NOT_REGISTERED",
    )
    expect(await code(t.withIdentity(mira).query(api.mealPlan.week, { start: monday }))).toBe("ACCOUNT_PENDING")
    expect(await code(t.mutation(api.mealPlan.add, plan))).toBe("UNAUTHENTICATED")
    expect(await code(t.withIdentity({ tokenIdentifier: "clerk|x" }).mutation(api.mealPlan.add, plan))).toBe(
      "NOT_REGISTERED",
    )
    expect(await code(t.withIdentity(mira).mutation(api.mealPlan.add, plan))).toBe("ACCOUNT_PENDING")
    expect(await t.run(async (ctx) => ctx.db.query("mealPlan").collect())).toEqual([])
  })
})
