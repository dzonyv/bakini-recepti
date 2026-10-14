import { v } from "convex/values"

import type { Doc, Id } from "./_generated/dataModel"
import { mutation, query } from "./_generated/server"
import { fail, requireUser } from "./lib/access"
import { normalize } from "./lib/normalize"
import { cleanRecipeInput, recipeInput } from "./lib/recipeInput"

const DEFAULT_LIMIT = 24
const MAX_LIMIT = 100
const MAX_QUERY_LENGTH = 100

function summary(recipe: Doc<"recipes">, category: Doc<"categories"> | undefined) {
  return {
    id: recipe._id,
    title: recipe.title,
    category: category ? { id: category._id, name: category.name, slug: category.slug } : null,
    prepTimeMinutes: recipe.prepTimeMinutes,
    servings: recipe.servings,
    difficulty: recipe.difficulty,
    imageUrl: recipe.imageUrl,
    createdAt: recipe._creationTime,
  }
}

/**
 * Newest recipes first, optionally narrowed to one category and a text query that matches the
 * title, category or any ingredient, ignoring case and diacritics. Reading stops as soon as one
 * more match than requested is found, so `hasMore` is cheap; the family catalog is small enough
 * that matching in the function beats a separately maintained search index.
 */
export const list = query({
  args: {
    q: v.optional(v.string()),
    categorySlug: v.optional(v.string()),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    await requireUser(ctx)
    const limit = args.limit ?? DEFAULT_LIMIT
    if (!Number.isInteger(limit) || limit < 1 || limit > MAX_LIMIT)
      fail("VALIDATION_FAILED", `Broj recepata mora biti između 1 i ${MAX_LIMIT}.`)
    const text = normalize(args.q ?? "")
    if (text.length > MAX_QUERY_LENGTH) fail("VALIDATION_FAILED", "Pretraga je predugačka.")

    const categories = new Map<Id<"categories">, Doc<"categories">>()
    for (const category of await ctx.db.query("categories").collect()) categories.set(category._id, category)

    let source
    if (args.categorySlug) {
      const category = await ctx.db
        .query("categories")
        .withIndex("by_slug", (q) => q.eq("slug", args.categorySlug!))
        .unique()
      if (!category || !category.active) return { items: [], hasMore: false }
      source = ctx.db.query("recipes").withIndex("by_category", (q) => q.eq("categoryId", category._id)).order("desc")
    } else {
      source = ctx.db.query("recipes").order("desc")
    }

    const ingredientNames = new Map<Id<"ingredients">, string>()
    if (text) {
      for (const ingredient of await ctx.db.query("ingredients").collect())
        ingredientNames.set(ingredient._id, ingredient.normalizedName.replace(/-/g, " "))
    }
    const matches = (recipe: Doc<"recipes">) =>
      !text ||
      normalize(recipe.title).includes(text) ||
      normalize(categories.get(recipe.categoryId)?.name ?? "").includes(text) ||
      recipe.ingredients.some((line) => (ingredientNames.get(line.ingredientId) ?? "").includes(text))

    const found: Doc<"recipes">[] = []
    for await (const recipe of source) {
      if (!matches(recipe)) continue
      found.push(recipe)
      if (found.length > limit) break
    }
    return {
      items: found.slice(0, limit).map((recipe) => summary(recipe, categories.get(recipe.categoryId))),
      hasMore: found.length > limit,
    }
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

    const [category, owner] = await Promise.all([ctx.db.get(recipe.categoryId), ctx.db.get(recipe.ownerId)])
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
      ...summary(recipe, category ?? undefined),
      description: recipe.description,
      ownerName: owner?.displayName ?? null,
      canEdit: recipe.ownerId === user._id,
      version: recipe.version,
      ingredients,
      steps: recipe.steps.map((instruction, index) => ({ position: index + 1, instruction })),
    }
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
    await ctx.db.delete(args.id)
  },
})
