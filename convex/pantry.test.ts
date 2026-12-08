import { convexTest } from "convex-test"
import { ConvexError } from "convex/values"
import { describe, expect, it } from "vitest"

import { api, internal } from "./_generated/api"
import type { Id } from "./_generated/dataModel"
import schema from "./schema"
import { modules } from "./test.setup"

const mira = { tokenIdentifier: "clerk|mira" }
const pera = { tokenIdentifier: "clerk|pera" }
const admin = { tokenIdentifier: "clerk|admin" }

// Seed: Prebranac (pasulj, crni luk, ulje, aleva paprika, lovorov list, so, biber, voda),
// Pita sa jabukama (kore za pitu, jabuke, šećer, cimet, ulje) and Punjene paprike (paprika,
// mleveno meso, pirinač, crni luk, paradajz, ulje, so, biber, voda).
async function setup() {
  const t = convexTest(schema, modules)
  await t.mutation(internal.seed.run, {})
  await t.run(async (ctx) => {
    for (const [token, name, role] of [
      [mira.tokenIdentifier, "Mira", "USER"],
      [pera.tokenIdentifier, "Pera", "USER"],
      [admin.tokenIdentifier, "Ana", "ADMIN"],
    ] as const)
      await ctx.db.insert("users", {
        tokenIdentifier: token,
        email: `${name}@example.test`,
        displayName: name,
        role,
        status: "ACTIVE",
      })
  })
  const ingredients = await t.run(async (ctx) => ctx.db.query("ingredients").collect())
  const id = (key: string) => ingredients.find((item) => item.normalizedName === key)!._id
  return { t, id }
}

async function code(promise: Promise<unknown>) {
  try {
    await promise
  } catch (error) {
    return error instanceof ConvexError ? (error.data as { code: string }).code : String(error)
  }
  return "no error"
}

async function stock(t: Awaited<ReturnType<typeof setup>>["t"], who: typeof mira, ids: Id<"ingredients">[]) {
  for (const ingredientId of ids) await t.withIdentity(who).mutation(api.pantry.set, { ingredientId, inPantry: true })
}

describe("pantry", () => {
  it("is private, alphabetical and idempotent", async () => {
    const { t, id } = await setup()

    await stock(t, mira, [id("so"), id("cimet"), id("so")])

    expect((await t.withIdentity(mira).query(api.pantry.list, {})).map((item) => item.name)).toEqual(["Cimet", "So"])
    expect(await t.withIdentity(pera).query(api.pantry.list, {})).toEqual([])

    await t.withIdentity(mira).mutation(api.pantry.set, { ingredientId: id("so"), inPantry: false })
    await t.withIdentity(mira).mutation(api.pantry.set, { ingredientId: id("so"), inPantry: false })
    expect((await t.withIdentity(mira).query(api.pantry.list, {})).map((item) => item.name)).toEqual(["Cimet"])

    expect(await t.withIdentity(mira).mutation(api.pantry.clear, {})).toBe(1)
    expect(await t.withIdentity(mira).query(api.pantry.list, {})).toEqual([])
  })

  it("ranks recipes by the share of ingredients at home and lists what is missing", async () => {
    const { t, id } = await setup()
    await stock(t, mira, [id("kore-za-pitu"), id("jabuke"), id("secer"), id("cimet"), id("pasulj"), id("crni-luk")])

    const { items, hasMore } = await t.withIdentity(mira).query(api.pantry.suggestions, {})

    expect(hasMore).toBe(false)
    expect(items.map((item) => item.title.split(" ")[0])).toEqual(["Pita", "Prebranac", "Punjene"])
    expect(items[0]).toMatchObject({ matchedCount: 4, totalCount: 5, matchPercent: 80, missingIngredients: ["Ulje"] })
    expect(items[1]).toMatchObject({ matchedCount: 2, totalCount: 8, matchPercent: 25 })
    expect(items[2].missingIngredients).toContain("Mleveno meso")
    expect(items[0].imageUrl).toMatch(/^demo-images\/.+\.jpg$/)
  })

  it("suggests nothing for an empty pantry and pages the rest", async () => {
    const { t, id } = await setup()

    expect(await t.withIdentity(mira).query(api.pantry.suggestions, {})).toEqual({
      items: [],
      hasMore: false,
      incomplete: false,
    })

    await stock(t, mira, [id("ulje")])
    const page = await t.withIdentity(mira).query(api.pantry.suggestions, { limit: 2 })
    expect(page.items).toHaveLength(2)
    expect(page.hasMore).toBe(true)
    expect(await code(t.withIdentity(mira).query(api.pantry.suggestions, { limit: 0 }))).toBe("VALIDATION_FAILED")

    const next = await t.withIdentity(mira).query(api.pantry.suggestions, { limit: 2, offset: 2 })
    expect(next.items.map((item) => item.recipeId)).not.toContain(page.items[0].recipeId)
    expect(next.items.map((item) => item.recipeId)).not.toContain(page.items[1].recipeId)
    expect(next.hasMore).toBe(false)
    expect(await code(t.withIdentity(mira).query(api.pantry.suggestions, { offset: -1 }))).toBe("VALIDATION_FAILED")
  })

  it("leaves pantries when an unused ingredient is deleted from the catalog", async () => {
    const { t } = await setup()
    const dill = await t.withIdentity(admin).mutation(api.catalogAdmin.createIngredient, { name: "Mirođija" })
    await stock(t, mira, [dill])

    await t.withIdentity(admin).mutation(api.catalogAdmin.deleteIngredient, { id: dill })

    expect(await t.withIdentity(mira).query(api.pantry.list, {})).toEqual([])
  })

  it("requires an approved account and an existing ingredient", async () => {
    const { t, id } = await setup()
    const dill = await t.withIdentity(admin).mutation(api.catalogAdmin.createIngredient, { name: "Mirođija" })
    await t.withIdentity(admin).mutation(api.catalogAdmin.deleteIngredient, { id: dill })

    expect(await code(t.withIdentity(mira).mutation(api.pantry.set, { ingredientId: dill, inPantry: true }))).toBe(
      "NOT_FOUND",
    )
    expect(await code(t.mutation(api.pantry.set, { ingredientId: id("so"), inPantry: true }))).toBe("UNAUTHENTICATED")
    expect(await code(t.query(api.pantry.suggestions, {}))).toBe("UNAUTHENTICATED")
  })
})
