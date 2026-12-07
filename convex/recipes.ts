import { v } from "convex/values"

import type { Doc, Id } from "./_generated/dataModel"
import { mutation, query, type QueryCtx } from "./_generated/server"
import { fail, requireUser } from "./lib/access"
import { MAX_COOKBOOK_RECIPES } from "./lib/cookbook"
import { normalize } from "./lib/normalize"
import { isBundledImage, recipeImageUrl } from "./lib/recipeImage"
import { cleanRecipeInput, recipeInput } from "./lib/recipeInput"
import { difficulty } from "./schema"

const DEFAULT_LIMIT = 24
const MAX_LIMIT = 100
const MAX_QUERY_LENGTH = 100
const MAX_PREP_TIME = 10080
// Sorting by title happens in memory; the family collection stays far below this bound.
const TITLE_SORT_SCAN = 2000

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

/**
 * Recipes for the shared family collection, filtered by text (title, category or ingredient,
 * ignoring case and diacritics), category, difficulty, preparation time and the caller's
 * favorites. Time-based sorts read through indexes and stop as soon as one more match than
 * requested is found, so `hasMore` is cheap; the title sort works in memory over a bounded scan.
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
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx)
    const limit = args.limit ?? DEFAULT_LIMIT
    if (!Number.isInteger(limit) || limit < 1 || limit > MAX_LIMIT)
      fail("VALIDATION_FAILED", `Broj recepata mora biti između 1 i ${MAX_LIMIT}.`)
    const offset = args.offset ?? 0
    if (!Number.isInteger(offset) || offset < 0 || offset >= TITLE_SORT_SCAN)
      fail("VALIDATION_FAILED", `Preskočiti se može od 0 do ${TITLE_SORT_SCAN - 1} recepata.`)
    const text = normalize(args.q ?? "")
    if (text.length > MAX_QUERY_LENGTH) fail("VALIDATION_FAILED", "Pretraga je predugačka.")
    const minPrepTime = prepTime(args.minPrepTime, "Najkraće vreme")
    const maxPrepTime = prepTime(args.maxPrepTime, "Najduže vreme")
    if (minPrepTime !== undefined && maxPrepTime !== undefined && minPrepTime > maxPrepTime)
      fail("VALIDATION_FAILED", "Najkraće vreme ne može biti veće od najdužeg.")
    const sort = args.sort ?? "newest"

    const categories = new Map<Id<"categories">, Doc<"categories">>()
    for (const category of await ctx.db.query("categories").collect()) categories.set(category._id, category)
    const favorites = await favoriteIds(ctx, user._id)
    if (args.favoritesOnly && favorites.size === 0) return { items: [], hasMore: false }

    let categoryId: Id<"categories"> | undefined
    if (args.categorySlug) {
      const category = await ctx.db
        .query("categories")
        .withIndex("by_slug", (q) => q.eq("slug", args.categorySlug!))
        .unique()
      if (!category || !category.active) return { items: [], hasMore: false }
      categoryId = category._id
    }

    const recipes = ctx.db.query("recipes")
    let source
    if (sort === "quickest" || sort === "slowest") {
      const order = sort === "quickest" ? "asc" : "desc"
      source = categoryId
        ? recipes.withIndex("by_category_prep_time", (q) => q.eq("categoryId", categoryId!)).order(order)
        : recipes.withIndex("by_prep_time").order(order)
    } else {
      const order = sort === "oldest" ? "asc" : "desc"
      source = categoryId
        ? recipes.withIndex("by_category", (q) => q.eq("categoryId", categoryId!)).order(order)
        : recipes.order(order)
    }

    const ingredientNames = new Map<Id<"ingredients">, string>()
    if (text) {
      for (const ingredient of await ctx.db.query("ingredients").collect())
        ingredientNames.set(ingredient._id, ingredient.normalizedName.replace(/-/g, " "))
    }
    const matches = (recipe: Doc<"recipes">) =>
      (!args.difficulty || recipe.difficulty === args.difficulty) &&
      (minPrepTime === undefined || recipe.prepTimeMinutes >= minPrepTime) &&
      (maxPrepTime === undefined || recipe.prepTimeMinutes <= maxPrepTime) &&
      (!args.favoritesOnly || favorites.has(recipe._id)) &&
      (!args.mineOnly || recipe.ownerId === user._id) &&
      (!text ||
        normalize(recipe.title).includes(text) ||
        normalize(categories.get(recipe.categoryId)?.name ?? "").includes(text) ||
        recipe.ingredients.some((line) => (ingredientNames.get(line.ingredientId) ?? "").includes(text)))

    const found: Doc<"recipes">[] = []
    // A title sort needs every match before ordering; other sorts stop one match past the page.
    const stopAt = sort === "title" ? TITLE_SORT_SCAN : offset + limit + 1
    for await (const recipe of source) {
      if (!matches(recipe)) continue
      found.push(recipe)
      if (found.length >= stopAt) break
    }
    if (sort === "title") found.sort((left, right) => left.title.localeCompare(right.title, "sr-Latn"))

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
      hasMore: found.length > offset + limit,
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
    const recipes = await ctx.db.query("recipes").take(RANDOM_SCAN)
    if (recipes.length === 0) return null
    return recipes[Math.floor(args.seed * recipes.length)]._id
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
 * prints. The browser orders the recipes into chapters by category.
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
    for (const raw of args.ids) {
      const id = ctx.db.normalizeId("recipes", raw)
      const recipe = id && (await ctx.db.get(id))
      if (!recipe) continue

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

export const remove = mutation({
  args: { id: v.id("recipes") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx)
    const current = await ctx.db.get(args.id)
    if (!current || current.ownerId !== user._id) fail("NOT_FOUND", "Recept ne postoji.")
    // Favorites of every member point at this recipe; remove them with it.
    const favorites = await ctx.db
      .query("favorites")
      .withIndex("by_recipe", (q) => q.eq("recipeId", args.id))
      .collect()
    for (const favorite of favorites) await ctx.db.delete(favorite._id)
    // So do the weekly menus that planned it.
    const planned = await ctx.db
      .query("mealPlan")
      .withIndex("by_recipe", (q) => q.eq("recipeId", args.id))
      .collect()
    for (const entry of planned) await ctx.db.delete(entry._id)
    // And every member's cooking history and notes for it.
    for (const table of ["cooked", "recipeNotes"] as const) {
      const rows = await ctx.db
        .query(table)
        .withIndex("by_recipe", (q) => q.eq("recipeId", args.id))
        .collect()
      for (const row of rows) await ctx.db.delete(row._id)
    }
    if (current.imageId) await ctx.storage.delete(current.imageId)
    await ctx.db.delete(args.id)
  },
})
