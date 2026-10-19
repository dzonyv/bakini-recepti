import { convexTest } from "convex-test"
import { ConvexError } from "convex/values"
import { describe, expect, it } from "vitest"

import { api, internal } from "./_generated/api"
import schema from "./schema"
import { modules } from "./test.setup"

const member = { tokenIdentifier: "clerk|member", email: "clan@example.test", name: "Član" }

async function seededWithMember(status: "ACTIVE" | "PENDING" = "ACTIVE") {
  const t = convexTest(schema, modules)
  await t.mutation(internal.seed.run, {})
  await t.run(async (ctx) => {
    await ctx.db.insert("users", {
      tokenIdentifier: member.tokenIdentifier,
      email: member.email,
      displayName: member.name,
      role: "USER",
      status,
    })
  })
  return t
}

async function errorCode(promise: Promise<unknown>) {
  try {
    await promise
  } catch (error) {
    return error instanceof ConvexError ? (error.data as { code: string }).code : String(error)
  }
  return "no error"
}

describe("recipes", () => {
  it("seeds idempotently", async () => {
    const t = await seededWithMember()

    expect(await t.mutation(internal.seed.run, {})).toMatchObject({
      categories: 6,
      ingredients: 32,
      recipesInserted: 0,
    })
  })

  it("lists newest first and matches title, category and ingredients without diacritics", async () => {
    const t = (await seededWithMember()).withIdentity(member)

    const all = await t.query(api.recipes.list, {})
    expect(all.items.map((recipe) => recipe.title)).toEqual([
      "Punjene paprike u paradajz sosu",
      "Pita sa jabukama i cimetom",
      "Prebranac iz rerne",
    ])
    expect(all.hasMore).toBe(false)

    expect((await t.query(api.recipes.list, { q: "PIRINAC" })).items.map((r) => r.title)).toEqual([
      "Punjene paprike u paradajz sosu",
    ])
    expect((await t.query(api.recipes.list, { q: "deserti" })).items).toHaveLength(1)
    expect((await t.query(api.recipes.list, { q: "  sečen" })).items).toHaveLength(0)
    expect((await t.query(api.recipes.list, { categorySlug: "glavno-jelo" })).items).toHaveLength(2)
    expect((await t.query(api.recipes.list, { categorySlug: "nepostojeca" })).items).toHaveLength(0)
  })

  it("reports more results beyond the limit", async () => {
    const t = (await seededWithMember()).withIdentity(member)

    const page = await t.query(api.recipes.list, { limit: 2 })

    expect(page.items).toHaveLength(2)
    expect(page.hasMore).toBe(true)
    expect(await errorCode(t.query(api.recipes.list, { limit: 0 }))).toBe("VALIDATION_FAILED")
  })

  it("pages past a hundred results with an offset, in every sort order", async () => {
    const base = await seededWithMember()
    await base.run(async (ctx) => {
      const { _id, _creationTime, ...recipe } = (await ctx.db.query("recipes").first())!
      for (let index = 0; index < 130; index++)
        await ctx.db.insert("recipes", {
          ...recipe,
          title: `Kopija ${String(index).padStart(3, "0")}`,
          prepTimeMinutes: index + 1,
        })
    })
    const t = base.withIdentity(member)

    for (const sort of ["newest", "title", "quickest"] as const) {
      const seen: string[] = []
      for (let offset = 0; ; offset += 24) {
        const page = await t.query(api.recipes.list, { sort, limit: 24, offset })
        seen.push(...page.items.map((item) => item.id))
        if (!page.hasMore) break
      }
      expect(seen).toHaveLength(133)
      expect(new Set(seen).size).toBe(133)
    }
    expect(await errorCode(t.query(api.recipes.list, { offset: -1 }))).toBe("VALIDATION_FAILED")
    expect(await errorCode(t.query(api.recipes.list, { offset: 1.5 }))).toBe("VALIDATION_FAILED")
  })

  it("returns a full detail and treats unknown ids as not found", async () => {
    const t = (await seededWithMember()).withIdentity(member)
    const [first] = (await t.query(api.recipes.list, { q: "prebranac" })).items

    const detail = await t.query(api.recipes.get, { id: first.id })

    expect(detail).toMatchObject({ title: "Prebranac iz rerne", ownerName: "Bakina kuhinja", canEdit: false })
    expect(detail.ingredients[0]).toMatchObject({ name: "Pasulj", quantity: 500, unit: "g", position: 1 })
    expect(detail.steps).toHaveLength(4)
    expect(await errorCode(t.query(api.recipes.get, { id: "ne-postoji" }))).toBe("NOT_FOUND")
  })

  it("picks a random recipe from the seed and validates it", async () => {
    const t = (await seededWithMember()).withIdentity(member)
    const all = (await t.query(api.recipes.list, { sort: "oldest", limit: 100 })).items.map((item) => item.id)

    expect(await t.query(api.recipes.random, { seed: 0 })).toBe(all[0])
    expect(await t.query(api.recipes.random, { seed: 0.999 })).toBe(all.at(-1))
    expect(await errorCode(t.query(api.recipes.random, { seed: 1 }))).toBe("VALIDATION_FAILED")
    expect(await errorCode(t.query(api.recipes.random, { seed: -0.1 }))).toBe("VALIDATION_FAILED")
  })

  it("has no random recipe in an empty collection", async () => {
    const t = convexTest(schema, modules)
    await t.run(async (ctx) => {
      await ctx.db.insert("users", {
        tokenIdentifier: member.tokenIdentifier,
        email: member.email,
        displayName: member.name,
        role: "USER",
        status: "ACTIVE",
      })
    })

    expect(await t.withIdentity(member).query(api.recipes.random, { seed: 0.5 })).toBeNull()
  })

  it("marks only the member's own recipes as theirs", async () => {
    const t = (await seededWithMember()).withIdentity(member)

    expect((await t.query(api.recipes.list, {})).items.every((item) => !item.isMine)).toBe(true)

    const base = await seededWithMember()
    const mine = await base.run(async (ctx) => {
      const me = await ctx.db
        .query("users")
        .withIndex("by_token", (q) => q.eq("tokenIdentifier", member.tokenIdentifier))
        .unique()
      const recipe = (await ctx.db.query("recipes").take(1))[0]
      await ctx.db.patch(recipe._id, { ownerId: me!._id })
      return recipe._id
    })
    const items = (await base.withIdentity(member).query(api.recipes.list, {})).items
    expect(items.filter((item) => item.isMine).map((item) => item.id)).toEqual([mine])
  })

  it("keeps the random recipe from anonymous, unknown and pending accounts", async () => {
    const pending = await seededWithMember("PENDING")

    expect(await errorCode(pending.query(api.recipes.random, { seed: 0 }))).toBe("UNAUTHENTICATED")
    expect(
      await errorCode(
        pending.withIdentity({ tokenIdentifier: "clerk|stranger" }).query(api.recipes.random, { seed: 0 }),
      ),
    ).toBe("NOT_REGISTERED")
    expect(await errorCode(pending.withIdentity(member).query(api.recipes.random, { seed: 0 }))).toBe("ACCOUNT_PENDING")
  })

  it("hides family recipes from anonymous, unknown and pending accounts", async () => {
    const pending = await seededWithMember("PENDING")

    expect(await errorCode(pending.query(api.recipes.list, {}))).toBe("UNAUTHENTICATED")
    expect(
      await errorCode(pending.withIdentity({ tokenIdentifier: "clerk|stranger" }).query(api.recipes.list, {})),
    ).toBe("NOT_REGISTERED")
    expect(await errorCode(pending.withIdentity(member).query(api.recipes.list, {}))).toBe("ACCOUNT_PENDING")
    expect(await errorCode(pending.withIdentity(member).query(api.categories.list, {}))).toBe("ACCOUNT_PENDING")
  })
})
