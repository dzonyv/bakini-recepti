import { convexTest } from "convex-test"
import { ConvexError } from "convex/values"
import { afterEach, describe, expect, it, vi } from "vitest"

import { api, internal } from "./_generated/api"
import type { Doc, Id } from "./_generated/dataModel"
import type { FunctionReturnType } from "convex/server"
import { LIMITS, MAX_RECIPE_TEXT, RECIPE_SCAN_BYTES, recipeReadBytes, type RecipeInput } from "./lib/recipeInput"
import { MAX_NEW_RECIPES_PER_DAY } from "./recipes"
import schema from "./schema"
import { modules } from "./test.setup"

const admin = { tokenIdentifier: "clerk|admin" }
const author = { tokenIdentifier: "clerk|author" }
const other = { tokenIdentifier: "clerk|other" }
const pending = { tokenIdentifier: "clerk|pending" }
const disabledAdmin = { tokenIdentifier: "clerk|disabled-admin" }
const stranger = { tokenIdentifier: "clerk|stranger" }

async function setup() {
  const t = convexTest(schema, modules)
  await t.mutation(internal.seed.run, {})
  const ids = await t.run(async (ctx) => {
    const insert = (token: string, name: string, role: "USER" | "ADMIN", status: Doc<"users">["status"]) =>
      ctx.db.insert("users", { tokenIdentifier: token, email: `${name}@example.test`, displayName: name, role, status })
    const users = {
      admin: await insert(admin.tokenIdentifier, "Ana", "ADMIN", "ACTIVE"),
      author: await insert(author.tokenIdentifier, "Autor", "USER", "ACTIVE"),
      other: await insert(other.tokenIdentifier, "Drugi", "USER", "ACTIVE"),
      pending: await insert(pending.tokenIdentifier, "Zoran", "USER", "PENDING"),
      disabledAdmin: await insert(disabledAdmin.tokenIdentifier, "Boban", "ADMIN", "DISABLED"),
    }
    const category = (await ctx.db.query("categories").first())!._id
    const ingredient = (await ctx.db.query("ingredients").first())!._id
    return { users, category, ingredient }
  })
  return { t, ...ids }
}

function input(category: Id<"categories">, ingredient: Id<"ingredients">, extra: Partial<RecipeInput> = {}) {
  return {
    title: "Pasulj",
    description: null,
    categoryId: category,
    prepTimeMinutes: 60,
    servings: 4,
    difficulty: "EASY" as const,
    imageUrl: null,
    ingredients: [{ ingredientId: ingredient, quantity: 500, unit: "g", note: null }],
    steps: ["Skuvati."],
    ...extra,
  }
}

/** Steps of `length` characters adding up to `total` characters. */
function stepsOf(total: number, length = 2000, char = "a") {
  const steps: string[] = []
  for (let left = total; left > 0; left -= length) steps.push(char.repeat(Math.min(length, left)))
  return steps
}

/** A recipe saved before the size limit: the most the per-field limits allow, in `char` letters. */
function oversized(base: Doc<"recipes">, title: string, char = "ž") {
  const { _id, _creationTime, ...rest } = base
  return { ...rest, title, steps: stepsOf(LIMITS.steps * LIMITS.instruction, LIMITS.instruction, char) }
}

async function code(promise: Promise<unknown>) {
  try {
    await promise
  } catch (error) {
    return error instanceof ConvexError ? (error.data as { code: string }).code : String(error)
  }
  return "no error"
}

async function message(promise: Promise<unknown>) {
  try {
    await promise
  } catch (error) {
    return error instanceof ConvexError ? (error.data as { message: string }).message : String(error)
  }
  return "no error"
}

afterEach(() => vi.useRealTimers())

describe("recipe size", () => {
  it("accepts a long real recipe and a recipe at the limit, and rejects one character more", async () => {
    const { t, category, ingredient } = await setup()
    const as = t.withIdentity(author)
    // A 1,000-character description and 30 steps of 300 characters.
    const long = input(category, ingredient, {
      description: "o".repeat(1000),
      steps: stepsOf(9000, 300, "č"),
    })
    await as.mutation(api.recipes.create, { recipe: long })

    // Title (6) + unit (1) + steps fill the limit exactly.
    const atLimit = input(category, ingredient, { steps: stepsOf(MAX_RECIPE_TEXT - 7) })
    await as.mutation(api.recipes.create, { recipe: atLimit })

    const tooLong = { ...atLimit, title: "Pasulj!" }
    expect(await message(as.mutation(api.recipes.create, { recipe: tooLong }))).toBe(
      "Recept može imati najviše 20.000 znakova teksta ukupno (naziv, poreklo, opis, jedinice, napomene i koraci), a ovaj ima 20.001. Skratite opis ili korake.",
    )
    expect(
      await code(
        as.mutation(api.recipes.create, {
          recipe: { ...atLimit, ingredients: [{ ...atLimit.ingredients[0], note: "x" }] },
        }),
      ),
    ).toBe("VALIDATION_FAILED")
    expect((await as.query(api.recipes.list, { mineOnly: true })).items).toHaveLength(2)
  })

  it("keeps the largest allowed recipe under 100 KiB and within the read estimate", async () => {
    const { t, category } = await setup()
    const catalog = await t.run(async (ctx) => (await ctx.db.query("ingredients").collect()).map((row) => row._id))
    // Three-byte characters everywhere, the longest image address and 200 ingredient lines.
    // An address can no longer be entered, but a recipe saved earlier may still hold one.
    const recipe = input(category, catalog[0], {
      title: "€".repeat(LIMITS.title),
      description: "€".repeat(LIMITS.description),
      ingredients: Array.from({ length: LIMITS.ingredients }, (_, index) => ({
        ingredientId: catalog[index % catalog.length],
        quantity: 9999999.999,
        unit: "€".repeat(10),
        note: index < 100 ? "€".repeat(20) : null,
      })),
    })
    const used = LIMITS.title + LIMITS.description + LIMITS.ingredients * 10 + 100 * 20
    recipe.steps = stepsOf(MAX_RECIPE_TEXT - used, 2000, "€")
    const id = await t.withIdentity(author).mutation(api.recipes.create, { recipe })
    await t.run((ctx) => ctx.db.patch(id, { imageUrl: "https://example.test/" + "a".repeat(LIMITS.imageUrl - 21) }))

    const stored = (await t.run((ctx) => ctx.db.get(id)))!
    const jsonBytes = new TextEncoder().encode(JSON.stringify(stored)).length
    expect(jsonBytes).toBeLessThan(100 * 1024)
    expect(recipeReadBytes(stored)).toBeGreaterThanOrEqual(jsonBytes)
    expect(recipeReadBytes(stored)).toBeLessThan(100 * 1024)
  })

  it("lets a recipe saved before the limit be read and edited, but not grow", async () => {
    const { t, category, ingredient } = await setup()
    const as = t.withIdentity(author)
    const id = await as.mutation(api.recipes.create, { recipe: input(category, ingredient) })
    const steps = stepsOf(30000)
    await t.run((ctx) => ctx.db.patch(id, { steps }))

    const detail = await as.query(api.recipes.get, { id })
    expect(detail.steps).toHaveLength(15)
    expect((await as.query(api.recipes.list, { q: "pasulj", mineOnly: true })).items).toHaveLength(1)

    // Saving it unchanged or shorter works.
    await as.mutation(api.recipes.update, { id, version: 0, recipe: input(category, ingredient, { steps }) })
    await as.mutation(api.recipes.update, {
      id,
      version: 1,
      recipe: input(category, ingredient, { title: "Pas", steps: steps.slice(0, 14) }),
    })
    // Growing it does not.
    expect(
      await message(
        as.mutation(api.recipes.update, {
          id,
          version: 2,
          recipe: input(category, ingredient, { title: "Pas", steps: [...steps.slice(0, 14), "a"] }),
        }),
      ),
    ).toBe(
      "Ovaj recept je sačuvan pre ograničenja od 20.000 znakova i ne može da postane duži od 28.004. Sada ima 28.005.",
    )
    // Nor in bytes: the same number of characters in two-byte letters is a larger recipe.
    expect(
      await message(
        as.mutation(api.recipes.update, {
          id,
          version: 2,
          recipe: input(category, ingredient, { title: "Pas", steps: [...steps.slice(0, 13), "ž".repeat(2000)] }),
        }),
      ),
    ).toMatch(/izmena bi ga povećala/)
    // Swapping letters without growing in bytes still works.
    await as.mutation(api.recipes.update, {
      id,
      version: 2,
      recipe: input(category, ingredient, { title: "Pas", steps: [...steps.slice(0, 13), "ž".repeat(1000)] }),
    })
    // The whole document counts, not only the text: "MEDIUM" is two bytes longer than "EASY".
    const same = { title: "Pas", steps: [...steps.slice(0, 13), "ž".repeat(1000)] }
    expect(
      await message(
        as.mutation(api.recipes.update, {
          id,
          version: 3,
          recipe: input(category, ingredient, { ...same, difficulty: "MEDIUM" }),
        }),
      ),
    ).toMatch(/izmena bi ga povećala/)
    await as.mutation(api.recipes.update, {
      id,
      version: 3,
      recipe: input(category, ingredient, { ...same, title: "P", difficulty: "MEDIUM" }),
    })
  })
})

describe("new recipes per day", () => {
  it(`stops a member at ${MAX_NEW_RECIPES_PER_DAY} new recipes in 24 hours`, async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-12-07T08:00:00Z"))
    const { t, category, ingredient } = await setup()
    const recipe = input(category, ingredient)

    for (let index = 0; index < MAX_NEW_RECIPES_PER_DAY; index++)
      await t.withIdentity(author).mutation(api.recipes.create, { recipe })
    const blocked = t.withIdentity(author).mutation(api.recipes.create, { recipe })
    expect(await message(blocked)).toBe(
      "U poslednja 24 sata ste dodali 30 recepata, koliko je najviše dozvoljeno. Sledeći možete dodati kad prođe 24 sata od prvog od njih.",
    )
    expect(await code(t.withIdentity(author).mutation(api.recipes.create, { recipe }))).toBe("RECIPE_LIMIT")

    // Other members and edits are not affected.
    await t.withIdentity(other).mutation(api.recipes.create, { recipe })
    const [own] = (await t.withIdentity(author).query(api.recipes.list, { mineOnly: true, limit: 1 })).items
    await t.withIdentity(author).mutation(api.recipes.update, { id: own.id, version: 0, recipe })

    // A day after the first ones, there is room again.
    vi.setSystemTime(new Date("2026-12-08T08:00:01Z"))
    await t.withIdentity(author).mutation(api.recipes.create, { recipe })
  })

  it("counts recipes saved before the size limit without reading past the budget", async () => {
    const { t, category, ingredient, users } = await setup()
    // 22 recipes of about 600 KB: fewer than 30, but more than one read may hold.
    await t.run(async (ctx) => {
      const base = (await ctx.db.query("recipes").first())!
      for (let index = 0; index < 22; index++)
        await ctx.db.insert("recipes", { ...oversized(base, `Dugačak ${index}`, "€"), ownerId: users.author })
    })

    expect(
      await message(t.withIdentity(author).mutation(api.recipes.create, { recipe: input(category, ingredient) })),
    ).toBe(
      "Recepti koje ste dodali u poslednja 24 sata su zajedno predugački. Sledeći možete dodati kad prođe 24 sata od prvog od njih.",
    )
    await t.withIdentity(other).mutation(api.recipes.create, { recipe: input(category, ingredient) })
  })

  it("counts deleted recipes no longer", async () => {
    const { t, category, ingredient } = await setup()
    const recipe = input(category, ingredient)
    const ids = []
    for (let index = 0; index < MAX_NEW_RECIPES_PER_DAY; index++)
      ids.push(await t.withIdentity(author).mutation(api.recipes.create, { recipe }))
    await t.withIdentity(author).mutation(api.recipes.remove, { id: ids[0] })

    await t.withIdentity(author).mutation(api.recipes.create, { recipe })
  })
})

/** Follows "Učitaj još" through every page of a list, by cursor. */
async function follow(
  as: { query: (ref: typeof api.recipes.list, args: object) => Promise<ListPage> },
  args: Record<string, unknown>,
  limit = 24,
) {
  const titles: string[] = []
  let cursor: ListPage["cursor"] = null
  let pages = 0
  for (;;) {
    const page: ListPage = await as.query(api.recipes.list, { ...args, limit, ...(cursor ? { cursor } : {}) })
    pages++
    titles.push(...page.items.map((item) => item.title))
    if (!page.hasMore) return { titles, pages }
    cursor = page.cursor
    expect(cursor).not.toBeNull()
  }
}

type ListPage = FunctionReturnType<typeof api.recipes.list>

describe("list cursor", () => {
  it("pages by cursor in the same order as one large page, ties included", async () => {
    const { t, category, ingredient } = await setup()
    const as = t.withIdentity(author)
    await t.run(async (ctx) => {
      const base = (await ctx.db.query("recipes").first())!
      const { _id, _creationTime, ...copy } = base
      for (let index = 0; index < 60; index++)
        await ctx.db.insert("recipes", {
          ...copy,
          title: `Kopija ${String(index).padStart(2, "0")}`,
          categoryId: index % 2 ? category : copy.categoryId,
          // Seven preparation times, so pages split inside a tie.
          prepTimeMinutes: 10 + (index % 7),
        })
    })
    void ingredient
    const categorySlug = await t.run(async (ctx) => (await ctx.db.get(category))!.slug)

    for (const sort of ["newest", "oldest", "quickest", "slowest"] as const)
      for (const slug of [undefined, categorySlug]) {
        const whole = await as.query(api.recipes.list, { sort, categorySlug: slug, limit: 100 })
        const { titles, pages } = await follow(as, { sort, categorySlug: slug }, 7)
        expect(titles, `${sort} ${slug}`).toEqual(whole.items.map((item) => item.title))
        expect(pages).toBeGreaterThan(2)
      }
  })

  it("continues at the cursor's position and skips only the recipes it names there", async () => {
    // Recipes added at the same moment share a position; the cursor lists those already shown.
    // convex-test gives every insert its own creation time, so the cursor is built by hand.
    const { t } = await setup()
    const as = t.withIdentity(author)
    const all = await t.run(async (ctx) => ctx.db.query("recipes").collect())
    expect(all.length).toBeGreaterThan(2)
    const [first, second] = [...all].sort((a, b) => b._creationTime - a._creationTime)

    const at = { creationTime: second._creationTime }
    const fromSecond = await as.query(api.recipes.list, { cursor: { ...at, ids: [] }, limit: 1 })
    expect(fromSecond.items.map((item) => item.id)).toEqual([second._id])
    const pastSecond = await as.query(api.recipes.list, { cursor: { ...at, ids: [second._id] }, limit: 1 })
    expect(pastSecond.items.map((item) => item.id)).not.toContain(second._id)
    expect(pastSecond.items.map((item) => item.id)).not.toContain(first._id)

    const [quickest] = [...all].sort(
      (a, b) => a.prepTimeMinutes - b.prepTimeMinutes || a._creationTime - b._creationTime,
    )
    const prepAt = { creationTime: quickest._creationTime, prepTime: quickest.prepTimeMinutes }
    const fromQuickest = await as.query(api.recipes.list, { sort: "quickest", cursor: { ...prepAt, ids: [] } })
    expect(fromQuickest.items[0].id).toBe(quickest._id)
    const pastQuickest = await as.query(api.recipes.list, {
      sort: "quickest",
      cursor: { ...prepAt, ids: [quickest._id] },
    })
    expect(pastQuickest.items.map((item) => item.id)).not.toContain(quickest._id)
    expect(pastQuickest.items).toHaveLength(all.length - 1)
  })

  it("lists favorites in the requested order, page by page", async () => {
    const { t } = await setup()
    const as = t.withIdentity(other)
    await t.run(async (ctx) => {
      const { _id, _creationTime, ...copy } = (await ctx.db.query("recipes").first())!
      for (let index = 0; index < 12; index++)
        await ctx.db.insert("recipes", { ...copy, title: `Omiljeni ${index}`, prepTimeMinutes: 5 + ((index * 7) % 11) })
    })
    const everything = await as.query(api.recipes.list, { limit: 100 })
    for (const item of everything.items.filter((_, index) => index % 2 === 0))
      await as.mutation(api.favorites.set, { recipeId: item.id, favorite: true })

    for (const sort of ["newest", "oldest", "quickest", "slowest", "title"] as const) {
      const whole = (await as.query(api.recipes.list, { sort, limit: 100 })).items
        .filter((item) => item.isFavorite)
        .map((item) => item.title)
      const single = await as.query(api.recipes.list, { favoritesOnly: true, sort, limit: 100 })
      expect(
        single.items.map((item) => item.title),
        sort,
      ).toEqual(whole)
      // Favorites sort in memory, so they page by offset and never by cursor.
      const paged: string[] = []
      for (let offset = 0; ; offset += 3) {
        const page = await as.query(api.recipes.list, { favoritesOnly: true, sort, limit: 3, offset })
        expect(page.cursor).toBeNull()
        paged.push(...page.items.map((item) => item.title))
        if (!page.hasMore) break
      }
      expect(paged, sort).toEqual(whole)
    }
  })

  it("rejects a cursor that does not fit the list", async () => {
    const { t } = await setup()
    const as = t.withIdentity(author)
    const cursor = { creationTime: Date.now(), ids: [] }

    for (const args of [
      { sort: "title" as const, cursor },
      { favoritesOnly: true, sort: "title" as const, cursor },
      // "Moji recepti" by preparation time sort in memory, so they page by offset.
      { mineOnly: true, sort: "quickest" as const, cursor: { ...cursor, prepTime: 10 } },
      { cursor, offset: 24 },
      { sort: "quickest" as const, cursor },
      { sort: "newest" as const, cursor: { ...cursor, prepTime: 10 } },
      { cursor: { creationTime: Number.NaN, ids: [] } },
    ])
      expect(await code(as.query(api.recipes.list, args)), JSON.stringify(args)).toBe("VALIDATION_FAILED")
    expect(await code(t.query(api.recipes.list, { cursor }))).toBe("UNAUTHENTICATED")
  })
})

describe("scans over very long recipes", () => {
  /** Forty-five recipes saved before the size limit, about 400 KB each: more than a 16 MiB read. */
  async function withOversized() {
    const ctx = await setup()
    const ids = await ctx.t.run(async (db) => {
      const base = (await db.db.query("recipes").first())!
      const ids: Id<"recipes">[] = []
      for (let index = 0; index < 45; index++)
        ids.push(await db.db.insert("recipes", oversized(base, `Dugačak ${String(index).padStart(2, "0")}`)))
      return ids
    })
    const perRecipe = await ctx.t.run(async (db) => recipeReadBytes((await db.db.get(ids[0]))!))
    expect(perRecipe * 45).toBeGreaterThan(16 * 1024 * 1024)
    return { ...ctx, ids, fits: Math.ceil(RECIPE_SCAN_BYTES / perRecipe) }
  }

  it("keeps the newest recipes on the main list and returns what fits for wider scans", async () => {
    const { t, fits } = await withOversized()
    const as = t.withIdentity(other)

    const newest = await as.query(api.recipes.list, {})
    expect(newest.items).toHaveLength(24)
    expect(newest).toMatchObject({ hasMore: true, incomplete: false })

    const byTitle = await as.query(api.recipes.list, { sort: "title", limit: 100 })
    expect(byTitle.items.length).toBeLessThanOrEqual(fits + 3)
    expect(byTitle.items.length).toBeGreaterThan(20)
    expect(byTitle.incomplete).toBe(true)

    // A search that matches nothing ends its page at the budget and continues from a cursor.
    const first = await as.query(api.recipes.list, { q: "nema-takvog" })
    expect(first).toMatchObject({ items: [], hasMore: true, incomplete: false })
    expect(first.cursor).not.toBeNull()
    const second = await as.query(api.recipes.list, { q: "nema-takvog", cursor: first.cursor! })
    expect(second).toMatchObject({ items: [], hasMore: false, cursor: null })
  })

  it("reaches an older recipe behind the long ones by continuing from the cursor, in every index order", async () => {
    const { t } = await withOversized()
    const as = t.withIdentity(other)

    for (const sort of ["newest", "oldest", "quickest", "slowest"] as const)
      for (const categorySlug of [undefined, "glavno-jelo"]) {
        const { titles, pages } = await follow(as, { q: "prebranac", sort, categorySlug })
        expect(titles, `${sort} ${categorySlug}`).toEqual(["Prebranac iz rerne"])
        // Newest first, the seeded recipe sits behind all the long ones.
        if (sort === "newest") expect(pages).toBeGreaterThan(1)
      }
  })

  it("ends a list whose cursor cannot move on instead of returning the same cursor", async () => {
    // Recipes already shown at the cursor's position took the whole budget (in real data only
    // possible with many imported recipes sharing one creation time).
    const { t, ids } = await withOversized()
    const as = t.withIdentity(other)
    const newest = await t.run(async (ctx) => (await ctx.db.query("recipes").order("desc").first())!._creationTime)

    const page = await as.query(api.recipes.list, { q: "nema-takvog", cursor: { creationTime: newest, ids } })

    expect(page).toMatchObject({ items: [], hasMore: false, incomplete: true, cursor: null })
  })

  it("sorts a category by title without reading other categories", async () => {
    const { t } = await withOversized()
    const as = t.withIdentity(other)
    // A recipe of another category added after all the long ones, so a scan of the whole
    // collection would run out of budget before reaching it.
    const { late, slug } = await t.run(async (ctx) => {
      const long = (await ctx.db.query("recipes").order("desc").first())!.categoryId
      const seed = (await ctx.db.query("recipes").collect()).find((recipe) => recipe.categoryId !== long)!
      const { _id, _creationTime, ...copy } = seed
      const late = await ctx.db.insert("recipes", { ...copy, title: "Kasni recept" })
      return { late, slug: (await ctx.db.get(seed.categoryId))!.slug }
    })

    const page = await as.query(api.recipes.list, { sort: "title", categorySlug: slug, limit: 100 })

    expect(page.incomplete).toBe(false)
    expect(page.items.map((item) => item.id)).toContain(late)
  })

  it("keeps favorites in order when they are too long together to read them all", async () => {
    const { t, ids } = await withOversized()
    const as = t.withIdentity(other)
    for (const recipeId of ids) await as.mutation(api.favorites.set, { recipeId, favorite: true })
    const demo = await t.run(async (ctx) => (await ctx.db.query("recipes").first())!._id)
    await as.mutation(api.favorites.set, { recipeId: demo, favorite: true })
    const titles = await t.run(async (ctx) => {
      const rows = await Promise.all([...ids, demo].map((id) => ctx.db.get(id)))
      return rows.map((row) => row!)
    })

    for (const sort of ["newest", "oldest"] as const) {
      const expected = [...titles]
        .sort((a, b) => (sort === "newest" ? b._creationTime - a._creationTime : a._creationTime - b._creationTime))
        .map((recipe) => recipe.title)
      const first = await as.query(api.recipes.list, { favoritesOnly: true, sort, limit: 5 })
      // Half the budget is not enough for every favorite, so the page comes from the index order.
      expect(first.items.map((item) => item.title)).toEqual(expected.slice(0, first.items.length))
      expect(first.items.length).toBeGreaterThan(0)
      expect(first.cursor).not.toBeNull()
      expect((await follow(as, { favoritesOnly: true, sort }, 5)).titles, sort).toEqual(expected)
    }
  })

  it("keeps a member's own recipes of one category complete despite their other long ones", async () => {
    const { t, users, ingredient } = await setup()
    const as = t.withIdentity(other)
    const { slug, late } = await t.run(async (ctx) => {
      const [long, short] = await ctx.db.query("categories").take(2)
      const base = (await ctx.db.query("recipes").first())!
      for (let index = 0; index < 45; index++)
        await ctx.db.insert("recipes", {
          ...oversized(base, `Moj dugački ${index}`),
          ownerId: users.other,
          categoryId: long._id,
        })
      const late = await ctx.db.insert("recipes", {
        ...oversized(base, "Moj kratki"),
        steps: ["Skuvati."],
        ownerId: users.other,
        categoryId: short._id,
      })
      return { slug: short.slug, late }
    })
    void ingredient

    for (const sort of ["title", "newest", "oldest", "quickest"] as const) {
      const page = await as.query(api.recipes.list, { mineOnly: true, categorySlug: slug, sort })
      expect(page, sort).toMatchObject({ items: [{ id: late }], hasMore: false, incomplete: false })
    }
  })

  it("reads at most 2,000 favorites and says when more were left out", async () => {
    const { t, users } = await setup()
    await t.run(async (ctx) => {
      const { _id, _creationTime, ...copy } = (await ctx.db.query("recipes").first())!
      for (let index = 0; index < 2001; index++) {
        const recipeId = await ctx.db.insert("recipes", { ...copy, title: `Omiljeni ${index}` })
        await ctx.db.insert("favorites", { userId: users.other, recipeId })
      }
    })

    // By title the favorites are read one by one; in index order they page by cursor instead.
    const page = await t.withIdentity(other).query(api.recipes.list, { favoritesOnly: true, sort: "title", limit: 100 })

    expect(page.items).toHaveLength(100)
    expect(page.incomplete).toBe(true)
    // Newest first, that many favorites go through the index order, so the newest come first.
    const newest = await t.withIdentity(other).query(api.recipes.list, { favoritesOnly: true, limit: 3 })
    expect(newest.items.map((item) => item.title)).toEqual(["Omiljeni 2000", "Omiljeni 1999", "Omiljeni 1998"])
  })

  it("says a title list is incomplete when 2,000 matches leave recipes unread", async () => {
    const { t, users } = await setup()
    await t.run(async (ctx) => {
      const { _id, _creationTime, ...copy } = (await ctx.db.query("recipes").first())!
      for (let index = 0; index < 2001; index++)
        await ctx.db.insert("recipes", { ...copy, ownerId: users.other, title: `Recept ${index}` })
    })

    const all = await t.withIdentity(other).query(api.recipes.list, { sort: "title", limit: 100 })
    expect(all.items).toHaveLength(100)
    expect(all.incomplete).toBe(true)
    const mine = await t.withIdentity(other).query(api.recipes.list, { mineOnly: true, sort: "title", limit: 100 })
    expect(mine.incomplete).toBe(true)
    // The same recipes fit the read budget: a search with few matches reads them all.
    const one = await t.withIdentity(other).query(api.recipes.list, { q: "Recept 2000", sort: "title" })
    expect(one.items.map((item) => item.title)).toEqual(["Recept 2000"])
    expect(one.incomplete).toBe(false)
  })

  it("keeps a member's own and favorite recipes complete despite others' long recipes", async () => {
    const { t, category, ingredient } = await setup()
    const as = t.withIdentity(other)
    const ownIds = []
    for (const [title, prepTimeMinutes] of [
      ["Brza supa", 10],
      ["Spora čorba", 90],
    ] as const)
      ownIds.push(
        await as.mutation(api.recipes.create, { recipe: input(category, ingredient, { title, prepTimeMinutes }) }),
      )
    const [demo] = (await as.query(api.recipes.list, { q: "prebranac" })).items
    await as.mutation(api.favorites.set, { recipeId: demo.id, favorite: true })
    // Added after the member's recipes, so they come first in every scan of the collection.
    await t.run(async (ctx) => {
      const base = (await ctx.db.query("recipes").first())!
      for (let index = 0; index < 45; index++) await ctx.db.insert("recipes", oversized(base, `Dugačak ${index}`))
    })

    for (const sort of ["newest", "title", "slowest"] as const) {
      const mine = await as.query(api.recipes.list, { mineOnly: true, sort })
      expect(mine.items.map((item) => item.title)).toEqual(
        sort === "title" ? ["Brza supa", "Spora čorba"] : ["Spora čorba", "Brza supa"],
      )
      expect(mine.incomplete).toBe(false)
    }
    expect((await as.query(api.recipes.list, { mineOnly: true, sort: "quickest" })).items.map((r) => r.id)).toEqual(
      ownIds,
    )
    for (const sort of ["newest", "title", "quickest"] as const)
      expect(await as.query(api.recipes.list, { favoritesOnly: true, sort })).toMatchObject({
        items: [{ id: demo.id }],
        hasMore: false,
        incomplete: false,
      })
    // The search inside favorites and the category filter still apply.
    expect((await as.query(api.recipes.list, { favoritesOnly: true, q: "nema-takvog" })).items).toEqual([])
    expect((await as.query(api.recipes.list, { mineOnly: true, categorySlug: "deserti" })).items).toEqual([])
  })

  it("still picks a random recipe and pantry suggestions", async () => {
    const { t, ingredient, fits } = await withOversized()
    const as = t.withIdentity(other)

    expect(await as.query(api.recipes.random, { seed: 0.999 })).not.toBeNull()

    await as.mutation(api.pantry.set, { ingredientId: ingredient, inPantry: true })
    const suggestions = await as.query(api.pantry.suggestions, { limit: 100 })
    expect(suggestions.items.length).toBeGreaterThan(0)
    expect(suggestions.items.length).toBeLessThanOrEqual(fits + 3)
    expect(suggestions.incomplete).toBe(true)
  })

  it("asks for fewer recipes when a cookbook selection is too long to read", async () => {
    const { t, ids } = await withOversized()
    const as = t.withIdentity(other)

    expect(await message(as.query(api.recipes.cookbook, { ids }))).toBe(
      "Izabrani recepti su zajedno predugački za jedan kuvar. Izaberite manje recepata.",
    )
    expect(await as.query(api.recipes.cookbook, { ids: ids.slice(0, 10) })).toHaveLength(10)
  })

  it("refuses to delete an ingredient when the recipes are too many to check", async () => {
    const { t } = await withOversized()
    const unused = await t.run((ctx) => ctx.db.insert("ingredients", { name: "Kurkuma", normalizedName: "kurkuma" }))

    expect(await message(t.withIdentity(admin).mutation(api.catalogAdmin.deleteIngredient, { id: unused }))).toBe(
      "Recepata ima previše da bi se proverilo da li se sastojak koristi, pa nije obrisan.",
    )
    expect(await t.run((ctx) => ctx.db.get(unused))).not.toBeNull()
  })
})

describe("administrator removes a recipe", () => {
  /** The author's recipe with a photo, another member's favorite, menu entry, cooking and note. */
  async function withTraces() {
    const ctx = await setup()
    const { t, category, ingredient, users } = ctx
    const id = await t.withIdentity(author).mutation(api.recipes.create, { recipe: input(category, ingredient) })
    const photo = await t.run(async (db) => {
      const photo = await db.storage.store(new Blob([new Uint8Array(10)], { type: "image/jpeg" }))
      await db.db.patch(id, { imageId: photo, imageUrl: null })
      await db.db.insert("favorites", { userId: users.other, recipeId: id })
      await db.db.insert("mealPlan", { userId: users.other, day: "2026-12-08", recipeId: id })
      await db.db.insert("cooked", { userId: users.other, recipeId: id, at: 1, day: "2026-12-01" })
      await db.db.insert("recipeNotes", { userId: users.other, recipeId: id, text: "Manje soli." })
      return photo
    })
    const traces = () =>
      t.run(async (db) => ({
        recipe: await db.db.get(id),
        photo: await db.db.system.get(photo),
        favorites: (await db.db.query("favorites").collect()).length,
        mealPlan: (await db.db.query("mealPlan").collect()).length,
        cooked: (await db.db.query("cooked").collect()).length,
        notes: (await db.db.query("recipeNotes").collect()).length,
      }))
    return { ...ctx, id, traces }
  }

  it("deletes another member's recipe with its favorites, menus, history, notes and photo", async () => {
    const { t, id, traces } = await withTraces()
    expect((await t.withIdentity(admin).query(api.recipes.get, { id })).canAdminRemove).toBe(true)

    await t.withIdentity(admin).mutation(api.recipes.adminRemove, { id })

    expect(await traces()).toEqual({ recipe: null, photo: null, favorites: 0, mealPlan: 0, cooked: 0, notes: 0 })
    expect(await code(t.withIdentity(admin).mutation(api.recipes.adminRemove, { id }))).toBe("NOT_FOUND")
  })

  it("removes a demo recipe too, and is offered only to administrators on others' recipes", async () => {
    const { t, category, ingredient } = await setup()
    const [demo] = (await t.withIdentity(admin).query(api.recipes.list, { q: "prebranac" })).items
    const own = await t.withIdentity(admin).mutation(api.recipes.create, { recipe: input(category, ingredient) })

    expect((await t.withIdentity(admin).query(api.recipes.get, { id: own })).canAdminRemove).toBe(false)
    expect((await t.withIdentity(author).query(api.recipes.get, { id: demo.id })).canAdminRemove).toBe(false)

    await t.withIdentity(admin).mutation(api.recipes.adminRemove, { id: demo.id })
    expect(await code(t.withIdentity(author).query(api.recipes.get, { id: demo.id }))).toBe("NOT_FOUND")
  })

  it("is refused to anonymous, unknown, pending, disabled and ordinary accounts", async () => {
    const { t, id, traces } = await withTraces()
    const before = await traces()

    expect(await code(t.mutation(api.recipes.adminRemove, { id }))).toBe("UNAUTHENTICATED")
    expect(await code(t.withIdentity(stranger).mutation(api.recipes.adminRemove, { id }))).toBe("NOT_REGISTERED")
    expect(await code(t.withIdentity(pending).mutation(api.recipes.adminRemove, { id }))).toBe("ACCOUNT_PENDING")
    expect(await code(t.withIdentity(disabledAdmin).mutation(api.recipes.adminRemove, { id }))).toBe("ACCOUNT_DISABLED")
    expect(await code(t.withIdentity(other).mutation(api.recipes.adminRemove, { id }))).toBe("FORBIDDEN")
    // Not even the author may use the administrator's way; their own is recipes.remove.
    expect(await code(t.withIdentity(author).mutation(api.recipes.adminRemove, { id }))).toBe("FORBIDDEN")

    expect(await traces()).toEqual(before)
    expect(before.recipe).not.toBeNull()
  })

  it("rejects an id that is not a recipe", async () => {
    const { t, users } = await setup()

    expect(
      await code(
        t.withIdentity(admin).mutation(api.recipes.adminRemove, { id: users.author as unknown as Id<"recipes"> }),
      ),
    ).not.toBe("no error")
    expect(
      await code(t.withIdentity(admin).mutation(api.recipes.adminRemove, { id: "nije-id" as Id<"recipes"> })),
    ).not.toBe("no error")
  })

  it("deletes notes in smaller batches", async () => {
    vi.useFakeTimers()
    const { t, id, traces, users } = await withTraces()
    await t.run(async (ctx) => {
      for (let index = 0; index < 600; index++)
        await ctx.db.insert("recipeNotes", { userId: users.other, recipeId: id, text: "ž".repeat(2000) })
    })

    await t.withIdentity(admin).mutation(api.recipes.adminRemove, { id })

    // 601 notes: the first transaction deletes 500 of them.
    expect((await traces()).notes).toBe(101)
    await t.finishAllScheduledFunctions(vi.runAllTimers)
    expect(await traces()).toEqual({ recipe: null, photo: null, favorites: 0, mealPlan: 0, cooked: 0, notes: 0 })
  })

  it("deletes thousands of linked rows in batches after the recipe itself is gone", async () => {
    vi.useFakeTimers()
    const { t, id, traces, users } = await withTraces()
    // One member planned the recipe on 9,000 days: more than one transaction may write.
    await t.run(async (ctx) => {
      const start = Date.UTC(2030, 0, 1)
      for (let index = 0; index < 9000; index++)
        await ctx.db.insert("mealPlan", {
          userId: users.other,
          day: new Date(start + index * 86400000).toISOString().slice(0, 10),
          recipeId: id,
        })
    })

    await t.withIdentity(admin).mutation(api.recipes.adminRemove, { id })

    // The recipe and its photo are gone at once; nothing new can point at it.
    const right = await traces()
    expect(right).toMatchObject({ recipe: null, photo: null })
    expect(right.mealPlan).toBeGreaterThan(0)
    expect(await code(t.withIdentity(other).mutation(api.favorites.set, { recipeId: id, favorite: true }))).toBe(
      "NOT_FOUND",
    )
    expect(await code(t.withIdentity(other).mutation(api.mealPlan.add, { day: "2026-12-09", recipeId: id }))).toBe(
      "NOT_FOUND",
    )
    expect((await t.withIdentity(other).query(api.mealPlan.week, { start: "2030-01-01" }))[0].entries).toEqual([])

    await t.finishAllScheduledFunctions(vi.runAllTimers)
    expect(await traces()).toEqual({ recipe: null, photo: null, favorites: 0, mealPlan: 0, cooked: 0, notes: 0 })
  })

  it("leaves the cascade of the author's own delete unchanged", async () => {
    const { t, id, traces } = await withTraces()

    await t.withIdentity(author).mutation(api.recipes.remove, { id })

    expect(await traces()).toEqual({ recipe: null, photo: null, favorites: 0, mealPlan: 0, cooked: 0, notes: 0 })
  })
})
