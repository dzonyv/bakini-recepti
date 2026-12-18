import { v, type Infer } from "convex/values"

import type { Doc, Id } from "./_generated/dataModel"
import { internal } from "./_generated/api"
import { internalMutation, mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server"
import { fail, requireAdmin, requireUser } from "./lib/access"
import { MAX_COOKBOOK_RECIPES } from "./lib/cookbook"
import { searchKey } from "./lib/normalize"
import { isBundledImage, recipeImageUrl } from "./lib/recipeImage"
import { cleanRecipeInput, readBudget, RECIPE_SCAN_BYTES, recipeInput } from "./lib/recipeInput"
import { difficulty } from "./schema"

const DEFAULT_LIMIT = 24
const MAX_LIMIT = 100
const MAX_QUERY_LENGTH = 100
const MAX_PREP_TIME = 10080
// Sorting by title happens in memory; the family collection stays far below this bound.
const TITLE_SORT_SCAN = 2000
// Favorites are read one by one; Convex allows 4,096 reads per function.
const FAVORITES_SCAN = 2000
// The share of the read budget for reading every favorite; the rest is for the index order.
const FAVORITES_BYTES = RECIPE_SCAN_BYTES / 2
/**
 * New recipes one member may add in 24 hours. Typing a recipe in takes minutes, so even a member
 * copying a whole notebook stays below it, while a script filling the collection stops quickly.
 */
export const MAX_NEW_RECIPES_PER_DAY = 30
const DAY_MS = 24 * 60 * 60 * 1000

export const sortOrder = v.union(
  v.literal("newest"),
  v.literal("oldest"),
  v.literal("quickest"),
  v.literal("slowest"),
  v.literal("title"),
)

function summary(
  recipe: Doc<"recipes">,
  category: Doc<"categories"> | undefined,
  isFavorite: boolean,
  image: string | null,
  userId: Id<"users">,
) {
  return {
    id: recipe._id,
    title: recipe.title,
    // "Od: Baka Mila" under the title; at most 80 characters, so lists carry it cheaply.
    origin: recipe.origin ?? null,
    category: category ? { id: category._id, name: category.name, slug: category.slug } : null,
    prepTimeMinutes: recipe.prepTimeMinutes,
    servings: recipe.servings,
    difficulty: recipe.difficulty,
    imageUrl: image,
    createdAt: recipe._creationTime,
    isFavorite,
    // Own recipes are never marked "Novo" for their author.
    isMine: recipe.ownerId === userId,
  }
}

async function favoriteIds(ctx: QueryCtx, userId: Id<"users">) {
  const favorites = await ctx.db
    .query("favorites")
    .withIndex("by_user_recipe", (q) => q.eq("userId", userId))
    .collect()
  return new Set(favorites.map((favorite) => favorite.recipeId))
}

function prepTime(value: number | undefined, field: string) {
  if (value !== undefined && (!Number.isInteger(value) || value < 1 || value > MAX_PREP_TIME))
    fail("VALIDATION_FAILED", `${field} mora biti ceo broj od 1 do ${MAX_PREP_TIME}.`)
  return value
}

/** The recipes with these ids that still exist. */
async function* recipesById(ctx: QueryCtx, ids: Iterable<Id<"recipes">>) {
  for (const id of ids) {
    const recipe = await ctx.db.get(id)
    if (recipe) yield recipe
  }
}

/**
 * Where "Učitaj još" continues a list read through an index: at the recipe with this creation
 * time (and, for the preparation-time sorts, this preparation time), skipping `ids`, the
 * recipes at exactly that position already shown. Creation times are not guaranteed to be
 * unique (imported data may repeat them), so the position alone could skip recipes.
 */
export const listCursor = v.object({
  creationTime: v.number(),
  prepTime: v.optional(v.number()),
  ids: v.array(v.id("recipes")),
})

type ListCursor = Infer<typeof listCursor>

type IndexSort = "newest" | "oldest" | "quickest" | "slowest"

function isPrepSort(sort: IndexSort) {
  return sort === "quickest" || sort === "slowest"
}

/** Recipes with the same key share one position in the index order of `sort`. */
function positionKey(sort: IndexSort, creationTime: number, prepTime: number | undefined) {
  return isPrepSort(sort) ? `${prepTime}|${creationTime}` : `${creationTime}`
}

function cursorAt(recipe: Doc<"recipes">, sort: IndexSort, ids: Id<"recipes">[]): ListCursor {
  return isPrepSort(sort)
    ? { creationTime: recipe._creationTime, prepTime: recipe.prepTimeMinutes, ids }
    : { creationTime: recipe._creationTime, ids }
}

/**
 * Recipes in `sort` order through an index, optionally only one category or (for the
 * creation-time sorts) one owner, starting at `after`'s position. A preparation-time position
 * continues in two ranges: the rest of the same preparation time, then the longer (or shorter)
 * ones. The caller skips `after.ids`.
 */
async function* indexed(
  ctx: QueryCtx,
  sort: IndexSort,
  filter: { categoryId?: Id<"categories">; ownerId?: Id<"users"> },
  after: ListCursor | undefined,
): AsyncGenerator<Doc<"recipes">> {
  const recipes = ctx.db.query("recipes")
  const { categoryId, ownerId } = filter
  if (sort === "newest" || sort === "oldest") {
    const asc = sort === "oldest"
    const order = asc ? "asc" : "desc"
    const time = after?.creationTime
    if (ownerId && categoryId)
      yield* recipes
        .withIndex("by_owner_category", (q) => {
          const both = q.eq("ownerId", ownerId).eq("categoryId", categoryId)
          if (time === undefined) return both
          return asc ? both.gte("_creationTime", time) : both.lte("_creationTime", time)
        })
        .order(order)
    else if (ownerId)
      yield* recipes
        .withIndex("by_owner", (q) => {
          const owner = q.eq("ownerId", ownerId)
          if (time === undefined) return owner
          return asc ? owner.gte("_creationTime", time) : owner.lte("_creationTime", time)
        })
        .order(order)
    else if (categoryId)
      yield* recipes
        .withIndex("by_category", (q) => {
          const category = q.eq("categoryId", categoryId)
          if (time === undefined) return category
          return asc ? category.gte("_creationTime", time) : category.lte("_creationTime", time)
        })
        .order(order)
    else
      yield* recipes
        .withIndex("by_creation_time", (q) => {
          if (time === undefined) return q
          return asc ? q.gte("_creationTime", time) : q.lte("_creationTime", time)
        })
        .order(order)
    return
  }

  const asc = sort === "quickest"
  const order = asc ? "asc" : "desc"
  if (!after) {
    yield* categoryId
      ? recipes.withIndex("by_category_prep_time", (q) => q.eq("categoryId", categoryId)).order(order)
      : recipes.withIndex("by_prep_time").order(order)
    return
  }
  const { creationTime, prepTime } = after
  if (prepTime === undefined) return
  if (categoryId) {
    yield* recipes
      .withIndex("by_category_prep_time", (q) => {
        const same = q.eq("categoryId", categoryId).eq("prepTimeMinutes", prepTime)
        return asc ? same.gte("_creationTime", creationTime) : same.lte("_creationTime", creationTime)
      })
      .order(order)
    yield* recipes
      .withIndex("by_category_prep_time", (q) => {
        const category = q.eq("categoryId", categoryId)
        return asc ? category.gt("prepTimeMinutes", prepTime) : category.lt("prepTimeMinutes", prepTime)
      })
      .order(order)
  } else {
    yield* recipes
      .withIndex("by_prep_time", (q) => {
        const same = q.eq("prepTimeMinutes", prepTime)
        return asc ? same.gte("_creationTime", creationTime) : same.lte("_creationTime", creationTime)
      })
      .order(order)
    yield* recipes
      .withIndex("by_prep_time", (q) => (asc ? q.gt("prepTimeMinutes", prepTime) : q.lt("prepTimeMinutes", prepTime)))
      .order(order)
  }
}

/** The same order the indexes give: ties by when the recipe was added. */
function compareRecipes(sort: Infer<typeof sortOrder>) {
  return (left: Doc<"recipes">, right: Doc<"recipes">) => {
    switch (sort) {
      case "newest":
        return right._creationTime - left._creationTime
      case "oldest":
        return left._creationTime - right._creationTime
      case "quickest":
        return left.prepTimeMinutes - right.prepTimeMinutes || left._creationTime - right._creationTime
      case "slowest":
        return right.prepTimeMinutes - left.prepTimeMinutes || right._creationTime - left._creationTime
      case "title":
        return left.title.localeCompare(right.title, "sr-Latn")
    }
  }
}

/**
 * Recipes for the shared family collection, filtered by text (title, origin, category or
 * ingredient, ignoring case and diacritics), category, difficulty, preparation time and the caller's
 * favorites. Time-based sorts read through indexes and stop as soon as one more match than
 * requested is found, so `hasMore` is cheap; the title sort works in memory over a bounded scan.
 * A scan also stops once it has read RECIPE_SCAN_BYTES of recipes. Through an index the page
 * then ends early with `hasMore` and a `cursor`, and the next page continues from there, so a
 * filter that matches little in a very large collection still reaches every recipe. Sorts in
 * memory (by title, favorites, and "Moji recepti" by preparation time) return what they found,
 * marked `incomplete`. Favorites read only the caller's favorite recipes, one by one, and "Moji
 * recepti" only the caller's own, through the owner index, so others' recipes cost them nothing.
 */
export const list = query({
  args: {
    q: v.optional(v.string()),
    categorySlug: v.optional(v.string()),
    difficulty: v.optional(difficulty),
    minPrepTime: v.optional(v.number()),
    maxPrepTime: v.optional(v.number()),
    favoritesOnly: v.optional(v.boolean()),
    /** Only recipes the caller added ("Moji recepti" in the cookbook picker). */
    mineOnly: v.optional(v.boolean()),
    sort: v.optional(sortOrder),
    limit: v.optional(v.number()),
    /** Results to skip: "Učitaj još" asks for the next page of `limit` results. */
    offset: v.optional(v.number()),
    /** Continue an index-ordered list after the previous page's `cursor` instead of an offset. */
    cursor: v.optional(listCursor),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx)
    const limit = args.limit ?? DEFAULT_LIMIT
    if (!Number.isInteger(limit) || limit < 1 || limit > MAX_LIMIT)
      fail("VALIDATION_FAILED", `Broj recepata mora biti između 1 i ${MAX_LIMIT}.`)
    const offset = args.offset ?? 0
    if (!Number.isInteger(offset) || offset < 0 || offset >= TITLE_SORT_SCAN)
      fail("VALIDATION_FAILED", `Preskočiti se može od 0 do ${TITLE_SORT_SCAN - 1} recepata.`)
    const text = searchKey(args.q ?? "")
    if (text.length > MAX_QUERY_LENGTH) fail("VALIDATION_FAILED", "Pretraga je predugačka.")
    const minPrepTime = prepTime(args.minPrepTime, "Najkraće vreme")
    const maxPrepTime = prepTime(args.maxPrepTime, "Najduže vreme")
    if (minPrepTime !== undefined && maxPrepTime !== undefined && minPrepTime > maxPrepTime)
      fail("VALIDATION_FAILED", "Najkraće vreme ne može biti veće od najdužeg.")
    const sort = args.sort ?? "newest"

    const categories = new Map<Id<"categories">, Doc<"categories">>()
    for (const category of await ctx.db.query("categories").collect()) categories.set(category._id, category)
    const favorites = await favoriteIds(ctx, user._id)

    // Favorites are read one by one and sorted in memory, all of them, so the order holds. A
    // member with more favorites than one query reads goes through the index order instead,
    // like the whole collection, and pages by cursor. "Moji recepti" read only the caller's own
    // recipes through the owner indexes; those have no preparation time, so those sorts (and
    // every title sort) order in memory too.
    const favoritesById =
      !!args.favoritesOnly && (sort === "title" || (favorites.size <= FAVORITES_SCAN && !args.cursor))
    const ownOnly = !!args.mineOnly && !args.favoritesOnly
    const indexSort =
      sort === "title" || favoritesById || (ownOnly && (sort === "quickest" || sort === "slowest")) ? undefined : sort
    const after = args.cursor
    if (after) {
      if (!indexSort || offset > 0) fail("VALIDATION_FAILED", "Nastavak liste nije ispravan.")
      if (
        !Number.isFinite(after.creationTime) ||
        isPrepSort(indexSort) !== (after.prepTime !== undefined) ||
        (after.prepTime !== undefined && !Number.isFinite(after.prepTime))
      )
        fail("VALIDATION_FAILED", "Nastavak liste nije ispravan.")
    }
    if (args.favoritesOnly && favorites.size === 0)
      return { items: [], hasMore: false, incomplete: false, cursor: null }

    let categoryId: Id<"categories"> | undefined
    if (args.categorySlug) {
      const category = await ctx.db
        .query("categories")
        .withIndex("by_slug", (q) => q.eq("slug", args.categorySlug!))
        .unique()
      if (!category || !category.active) return { items: [], hasMore: false, incomplete: false, cursor: null }
      categoryId = category._id
    }

    const ingredientNames = new Map<Id<"ingredients">, string>()
    if (text) {
      for (const ingredient of await ctx.db.query("ingredients").collect())
        ingredientNames.set(ingredient._id, ingredient.normalizedName.replace(/-/g, " "))
    }
    const matches = (recipe: Doc<"recipes">) =>
      (!categoryId || recipe.categoryId === categoryId) &&
      (!args.difficulty || recipe.difficulty === args.difficulty) &&
      (minPrepTime === undefined || recipe.prepTimeMinutes >= minPrepTime) &&
      (maxPrepTime === undefined || recipe.prepTimeMinutes <= maxPrepTime) &&
      (!args.favoritesOnly || favorites.has(recipe._id)) &&
      (!args.mineOnly || recipe.ownerId === user._id) &&
      (!text ||
        searchKey(recipe.title).includes(text) ||
        searchKey(recipe.origin ?? "").includes(text) ||
        searchKey(categories.get(recipe.categoryId)?.name ?? "").includes(text) ||
        recipe.ingredients.some((line) => (ingredientNames.get(line.ingredientId) ?? "").includes(text)))

    /**
     * Reads `source` in `order` (undefined: any order, sorted afterwards) until one match past
     * the page, or every match when sorting in memory, or until `spend` runs out.
     */
    async function scan(
      source: AsyncIterable<Doc<"recipes">>,
      order: IndexSort | undefined,
      spend: (recipe: Doc<"recipes">) => boolean,
    ) {
      const found: Doc<"recipes">[] = []
      // Sorting in memory needs every match first; index order stops one match past the page.
      const stopAt = order ? offset + limit + 1 : TITLE_SORT_SCAN
      let exhausted = false
      let unread = false
      // Recipes shown before at the cursor's position, and the recipes read at the current one.
      const from = order ? after : undefined
      const shown = new Set(from?.ids ?? [])
      let tieKey = from && order ? positionKey(order, from.creationTime, from.prepTime) : ""
      let tieIds: Id<"recipes">[] = [...(from?.ids ?? [])]
      let lastRead: Doc<"recipes"> | undefined
      let pageEnd: { recipe: Doc<"recipes">; ids: Id<"recipes">[] } | undefined
      for await (const recipe of source) {
        // Out of budget, or (sorting in memory) at the cap: a recipe is left unread.
        if (exhausted || (!order && found.length >= stopAt)) {
          unread = true
          break
        }
        exhausted = !spend(recipe)
        if (shown.has(recipe._id)) continue
        if (order) {
          const key = positionKey(order, recipe._creationTime, recipe.prepTimeMinutes)
          if (key !== tieKey) {
            tieKey = key
            tieIds = []
          }
          tieIds.push(recipe._id)
        }
        lastRead = recipe
        if (!matches(recipe)) continue
        found.push(recipe)
        if (order && found.length === offset + limit) pageEnd = { recipe, ids: [...tieIds] }
        // Index order stops one match past the page; in memory the next recipe, if any, says
        // whether the cap left some unread.
        if (order && found.length >= stopAt) break
      }
      return { found, unread, lastRead, pageEnd, tieIds }
    }

    // True when recipes were left unread: an in-memory result may miss some.
    let incomplete = false
    let order = indexSort
    let read: Awaited<ReturnType<typeof scan>>
    if (favoritesById && sort !== "title") {
      // Every favorite (at most FAVORITES_SCAN here), sorted in memory, while they fit half the
      // budget. Favorites too long together to read them all go through the index order with
      // the other half instead: fewer on this page, but in order, and the cursor goes on.
      read = await scan(recipesById(ctx, favorites), undefined, readBudget(FAVORITES_BYTES))
      if (read.unread) {
        order = sort
        read = await scan(
          indexed(ctx, sort, { categoryId }, undefined),
          sort,
          readBudget(RECIPE_SCAN_BYTES - FAVORITES_BYTES),
        )
      }
    } else {
      let source: AsyncIterable<Doc<"recipes">>
      if (indexSort) source = indexed(ctx, indexSort, { categoryId, ownerId: ownOnly ? user._id : undefined }, after)
      else if (favoritesById) {
        // By title: one read per favorite; a member with more favorites than this sees part of them.
        const ids = [...favorites].slice(0, FAVORITES_SCAN)
        incomplete = favorites.size > ids.length
        source = recipesById(ctx, ids)
      } else if (ownOnly) {
        const owner = user._id
        const id = categoryId
        source = id
          ? ctx.db.query("recipes").withIndex("by_owner_category", (q) => q.eq("ownerId", owner).eq("categoryId", id))
          : ctx.db.query("recipes").withIndex("by_owner", (q) => q.eq("ownerId", owner))
      } else if (categoryId) {
        // By title within a category: only that category's recipes count against the budget.
        const id = categoryId
        source = ctx.db.query("recipes").withIndex("by_category", (q) => q.eq("categoryId", id))
      } else source = ctx.db.query("recipes")
      read = await scan(source, indexSort, readBudget())
    }
    const { found, unread, lastRead, pageEnd, tieIds } = read

    let cursor: ListCursor | null = null
    if (!order) {
      found.sort(compareRecipes(sort))
      incomplete ||= unread
    } else if (found.length > offset + limit && pageEnd) {
      // The next page starts after the last recipe shown...
      cursor = cursorAt(pageEnd.recipe, order, pageEnd.ids)
    } else if (unread) {
      // ...or after the last one read when the read budget ended this page early. If recipes
      // already shown at the cursor's position took the whole budget (many with the same
      // position, possible only in imported data), the list cannot move on: it ends, incomplete.
      if (lastRead) cursor = cursorAt(lastRead, order, tieIds)
      else incomplete = true
    }

    return {
      items: await Promise.all(
        found
          .slice(offset, offset + limit)
          .map(async (recipe) =>
            summary(
              recipe,
              categories.get(recipe.categoryId),
              favorites.has(recipe._id),
              await recipeImageUrl(ctx, recipe),
              user._id,
            ),
          ),
      ),
      hasMore: cursor !== null || found.length > offset + limit,
      incomplete,
      cursor,
    }
  },
})

/** Recipes considered for "Iznenadi me"; a family collection stays well below this. */
const RANDOM_SCAN = 1000

/**
 * A random recipe for "Iznenadi me". The browser sends the random number, so the query stays
 * deterministic for Convex; `null` when there are no recipes yet.
 */
export const random = query({
  args: { seed: v.number() },
  handler: async (ctx, args) => {
    await requireUser(ctx)
    if (!Number.isFinite(args.seed) || args.seed < 0 || args.seed >= 1)
      fail("VALIDATION_FAILED", "Nasumičan broj mora biti od 0 do 1.")
    const ids: Id<"recipes">[] = []
    const spend = readBudget()
    for await (const recipe of ctx.db.query("recipes")) {
      ids.push(recipe._id)
      if (ids.length >= RANDOM_SCAN || !spend(recipe)) break
    }
    if (ids.length === 0) return null
    return ids[Math.floor(args.seed * ids.length)]
  },
})

export const get = query({
  args: { id: v.string() },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx)
    // Accept any string so a stale or hand-edited link reads as "not found" instead of a crash.
    const id = ctx.db.normalizeId("recipes", args.id)
    const recipe = id && (await ctx.db.get(id))
    if (!recipe) fail("NOT_FOUND", "Recept ne postoji.")

    const [category, owner, favorite] = await Promise.all([
      ctx.db.get(recipe.categoryId),
      ctx.db.get(recipe.ownerId),
      ctx.db
        .query("favorites")
        .withIndex("by_user_recipe", (q) => q.eq("userId", user._id).eq("recipeId", recipe._id))
        .unique(),
    ])
    const ingredients = await Promise.all(
      recipe.ingredients.map(async (line, index) => {
        const ingredient = await ctx.db.get(line.ingredientId)
        return {
          ingredientId: line.ingredientId,
          name: ingredient?.name ?? "Nepoznat sastojak",
          quantity: line.quantity,
          unit: line.unit,
          note: line.note,
          position: index + 1,
        }
      }),
    )
    return {
      ...summary(recipe, category ?? undefined, favorite !== null, await recipeImageUrl(ctx, recipe), user._id),
      // What the edit form sends back: a bundled demo photo, never a storage URL. Any other stored
      // address is neither shown nor sent, so the next save of the recipe clears it.
      externalImageUrl:
        !recipe.imageId && recipe.imageUrl !== null && isBundledImage(recipe.imageUrl) ? recipe.imageUrl : null,
      hasUploadedImage: recipe.imageId !== undefined,
      description: recipe.description,
      ownerName: owner?.displayName ?? null,
      canEdit: recipe.ownerId === user._id,
      // An administrator may remove another member's recipe ("Ukloni recept").
      canAdminRemove: user.role === "ADMIN" && recipe.ownerId !== user._id,
      version: recipe.version,
      ingredients,
      steps: recipe.steps.map((instruction, index) => ({ position: index + 1, instruction })),
    }
  },
})

/**
 * Everything the printed family cookbook needs for the chosen recipes, at most
 * MAX_COOKBOOK_RECIPES of them. Every active member may read the whole family collection, so
 * any recipe id is allowed; ids of deleted recipes are skipped, so an old selection still
 * prints. The browser orders the recipes into chapters by category. Sixty recipes within
 * MAX_RECIPE_TEXT read at most about 5.3 MiB; only recipes saved before that limit can use up
 * the read budget, and then the member is asked to choose fewer.
 */
export const cookbook = query({
  args: { ids: v.array(v.string()) },
  handler: async (ctx, args) => {
    await requireUser(ctx)
    if (args.ids.length === 0) fail("VALIDATION_FAILED", "Izaberite bar jedan recept.")
    if (args.ids.length > MAX_COOKBOOK_RECIPES)
      fail("VALIDATION_FAILED", `Kuvar može imati najviše ${MAX_COOKBOOK_RECIPES} recepata.`)
    if (new Set(args.ids).size !== args.ids.length) fail("VALIDATION_FAILED", "Recept je izabran dva puta.")

    const categories = new Map<Id<"categories">, Doc<"categories"> | null>()
    const owners = new Map<Id<"users">, string | null>()
    const ingredientNames = new Map<Id<"ingredients">, string>()
    const recipes = []
    const spend = readBudget()
    for (const raw of args.ids) {
      const id = ctx.db.normalizeId("recipes", raw)
      const recipe = id && (await ctx.db.get(id))
      if (!recipe) continue
      if (!spend(recipe))
        fail("VALIDATION_FAILED", "Izabrani recepti su zajedno predugački za jedan kuvar. Izaberite manje recepata.")

      if (!categories.has(recipe.categoryId)) categories.set(recipe.categoryId, await ctx.db.get(recipe.categoryId))
      if (!owners.has(recipe.ownerId))
        owners.set(recipe.ownerId, (await ctx.db.get(recipe.ownerId))?.displayName ?? null)
      const ingredients = []
      for (const [index, line] of recipe.ingredients.entries()) {
        if (!ingredientNames.has(line.ingredientId))
          ingredientNames.set(line.ingredientId, (await ctx.db.get(line.ingredientId))?.name ?? "Nepoznat sastojak")
        ingredients.push({
          position: index + 1,
          name: ingredientNames.get(line.ingredientId)!,
          quantity: line.quantity,
          unit: line.unit,
          note: line.note,
        })
      }
      const category = categories.get(recipe.categoryId)
      recipes.push({
        id: recipe._id,
        title: recipe.title,
        origin: recipe.origin ?? null,
        category: category ? { name: category.name, displayOrder: category.displayOrder } : null,
        ownerName: owners.get(recipe.ownerId) ?? null,
        description: recipe.description,
        prepTimeMinutes: recipe.prepTimeMinutes,
        servings: recipe.servings,
        difficulty: recipe.difficulty,
        imageUrl: await recipeImageUrl(ctx, recipe),
        ingredients,
        steps: recipe.steps,
      })
    }
    return recipes
  },
})

export const create = mutation({
  args: { recipe: recipeInput },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx)
    // Within the size limit these are at most 30 recipes of about 90 KiB each; the read budget
    // covers longer ones saved before that limit, which count as a full day's worth.
    const spend = readBudget()
    let lastDay = 0
    for await (const recipe of ctx.db
      .query("recipes")
      .withIndex("by_owner", (q) => q.eq("ownerId", user._id).gt("_creationTime", Date.now() - DAY_MS))) {
      if (++lastDay >= MAX_NEW_RECIPES_PER_DAY)
        fail(
          "RECIPE_LIMIT",
          `U poslednja 24 sata ste dodali ${MAX_NEW_RECIPES_PER_DAY} recepata, koliko je najviše dozvoljeno. Sledeći možete dodati kad prođe 24 sata od prvog od njih.`,
        )
      if (!spend(recipe))
        fail(
          "RECIPE_LIMIT",
          "Recepti koje ste dodali u poslednja 24 sata su zajedno predugački. Sledeći možete dodati kad prođe 24 sata od prvog od njih.",
        )
    }
    const content = await cleanRecipeInput(ctx, args.recipe)
    return await ctx.db.insert("recipes", { ...content, ownerId: user._id, version: 0 })
  },
})

/**
 * Replaces the whole content of the caller's own recipe. `version` must match the stored one,
 * so two devices editing the same recipe cannot silently overwrite each other.
 */
export const update = mutation({
  args: { id: v.id("recipes"), version: v.number(), recipe: recipeInput },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx)
    const current = await ctx.db.get(args.id)
    // Someone else's recipe looks the same as a missing one.
    if (!current || current.ownerId !== user._id) fail("NOT_FOUND", "Recept ne postoji.")
    if (current.version !== args.version)
      fail("VERSION_CONFLICT", "Recept je u međuvremenu izmenjen. Učitajte najnoviju verziju.")
    const content = await cleanRecipeInput(ctx, args.recipe, current)
    // An uploaded photo is managed by images.ts; content edits never replace it.
    if (current.imageId) content.imageUrl = null
    await ctx.db.patch(args.id, { ...content, version: current.version + 1 })
    return args.id
  },
})

/**
 * Rows deleted in one transaction. Convex allows 16,000 written documents per mutation; a
 * recipe planned by one member on thousands of days would otherwise block its own deletion.
 */
const LINK_BATCH = 4000
// Notes hold up to 2,000 characters (about 6 KB), so fewer of them fit the 16 MiB read limit.
const NOTE_BATCH = 500

/** Deletes up to LINK_BATCH rows that point at the recipe; true when none are left. */
async function deleteLinks(ctx: MutationCtx, recipeId: Id<"recipes">) {
  let left = LINK_BATCH
  for (const table of ["recipeShares", "favorites", "mealPlan", "cooked", "recipeNotes"] as const) {
    const batch = table === "recipeNotes" ? Math.min(left, NOTE_BATCH) : left
    const rows = await ctx.db
      .query(table)
      .withIndex("by_recipe", (q) => q.eq("recipeId", recipeId))
      .take(batch)
    for (const row of rows) await ctx.db.delete(row._id)
    left -= rows.length
    // A full batch may have left more behind; the next transaction looks again.
    if (rows.length === batch) return false
  }
  return true
}

/**
 * Deletes a recipe with everything that points at it: shared links, every member's favorites,
 * weekly menus, cooking history and notes, and its uploaded photo. The recipe and photo go at once, so
 * nothing new can point at it; rows beyond one batch are deleted by `deleteRecipeLinks` right
 * after. Callers check who may delete it.
 */
async function deleteRecipe(ctx: MutationCtx, recipe: Doc<"recipes">) {
  if (recipe.imageId) await ctx.storage.delete(recipe.imageId)
  await ctx.db.delete(recipe._id)
  if (!(await deleteLinks(ctx, recipe._id)))
    await ctx.scheduler.runAfter(0, internal.recipes.deleteRecipeLinks, { recipeId: recipe._id })
}

/** Continues deleting what pointed at a deleted recipe, one batch per transaction. */
export const deleteRecipeLinks = internalMutation({
  args: { recipeId: v.id("recipes") },
  handler: async (ctx, args): Promise<void> => {
    if (!(await deleteLinks(ctx, args.recipeId)))
      await ctx.scheduler.runAfter(0, internal.recipes.deleteRecipeLinks, { recipeId: args.recipeId })
  },
})

/** Deletes the caller's own recipe. */
export const remove = mutation({
  args: { id: v.id("recipes") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx)
    const current = await ctx.db.get(args.id)
    if (!current || current.ownerId !== user._id) fail("NOT_FOUND", "Recept ne postoji.")
    await deleteRecipe(ctx, current)
  },
})

/**
 * Administrator: deletes any member's recipe, for example one a banned member left behind or one
 * that is too large, with the same clean-up as `remove`.
 */
export const adminRemove = mutation({
  args: { id: v.id("recipes") },
  handler: async (ctx, args) => {
    await requireAdmin(ctx)
    const recipe = await ctx.db.get(args.id)
    if (!recipe) fail("NOT_FOUND", "Recept ne postoji.")
    await deleteRecipe(ctx, recipe)
  },
})
