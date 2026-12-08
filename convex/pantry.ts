import { v } from "convex/values"

import type { Doc, Id } from "./_generated/dataModel"
import { mutation, query, type QueryCtx } from "./_generated/server"
import { fail, requireUser } from "./lib/access"
import { recipeImageUrl } from "./lib/recipeImage"
import { readBudget } from "./lib/recipeInput"

const DEFAULT_LIMIT = 24

const MAX_LIMIT = 100

// Suggestions rank every recipe in memory; the family collection stays far below this bound.
// The scan also stops at RECIPE_SCAN_BYTES, so very long recipes cannot break it.
const SUGGESTION_SCAN = 2000

async function pantryOf(ctx: QueryCtx, userId: Id<"users">) {
  return await ctx.db
    .query("pantry")
    .withIndex("by_user_ingredient", (q) => q.eq("userId", userId))
    .collect()
}

/** The caller's pantry, alphabetically. */
export const list = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx)
    const items = await Promise.all(
      (await pantryOf(ctx, user._id)).map(async (item) => ({
        ingredientId: item.ingredientId,
        name: (await ctx.db.get(item.ingredientId))?.name ?? "Nepoznat sastojak",
      })),
    )
    return items.sort((left, right) => left.name.localeCompare(right.name, "sr-Latn"))
  },
})

/** Adds an ingredient to the caller's pantry or removes it. Idempotent in both directions. */
export const set = mutation({
  args: { ingredientId: v.id("ingredients"), inPantry: v.boolean() },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx)
    if (!(await ctx.db.get(args.ingredientId))) fail("NOT_FOUND", "Sastojak ne postoji u katalogu.")
    const existing = await ctx.db
      .query("pantry")
      .withIndex("by_user_ingredient", (q) => q.eq("userId", user._id).eq("ingredientId", args.ingredientId))
      .unique()
    if (args.inPantry && !existing) await ctx.db.insert("pantry", { userId: user._id, ingredientId: args.ingredientId })
    if (!args.inPantry && existing) await ctx.db.delete(existing._id)
    return args.inPantry
  },
})

/** Empties the caller's pantry. */
export const clear = mutation({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx)
    const items = await pantryOf(ctx, user._id)
    for (const item of items) await ctx.db.delete(item._id)
    return items.length
  },
})

/**
 * Recipes the caller can make with what is at home: ranked by the share of a recipe's distinct
 * ingredients already in the pantry, then by fewest missing ingredients, then by title. Only
 * recipes with at least one ingredient at home are suggested.
 */
export const suggestions = query({
  args: {
    limit: v.optional(v.number()),
    /** Suggestions to skip: "Još predloga" asks for the next page of `limit` suggestions. */
    offset: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx)
    const limit = args.limit ?? DEFAULT_LIMIT
    if (!Number.isInteger(limit) || limit < 1 || limit > MAX_LIMIT)
      fail("VALIDATION_FAILED", `Broj predloga mora biti između 1 i ${MAX_LIMIT}.`)
    const offset = args.offset ?? 0
    if (!Number.isInteger(offset) || offset < 0 || offset >= SUGGESTION_SCAN)
      fail("VALIDATION_FAILED", `Preskočiti se može od 0 do ${SUGGESTION_SCAN - 1} predloga.`)

    const pantry = new Set((await pantryOf(ctx, user._id)).map((item) => item.ingredientId))
    if (pantry.size === 0) return { items: [], hasMore: false, incomplete: false }

    const names = new Map<Id<"ingredients">, string>()
    for (const ingredient of await ctx.db.query("ingredients").collect()) names.set(ingredient._id, ingredient.name)

    const ranked: {
      recipe: Doc<"recipes">
      matched: number
      total: number
      missing: string[]
    }[] = []
    const spend = readBudget()
    let scanned = 0
    let exhausted = false
    // True when the read budget ran out with recipes left unread: suggestions may miss some.
    let incomplete = false
    for await (const recipe of ctx.db.query("recipes")) {
      if (exhausted) {
        incomplete = true
        break
      }
      exhausted = !spend(recipe)
      const distinct = [...new Set(recipe.ingredients.map((line) => line.ingredientId))]
      const matched = distinct.filter((id) => pantry.has(id)).length
      if (matched > 0)
        ranked.push({
          recipe,
          matched,
          total: distinct.length,
          missing: distinct
            .filter((id) => !pantry.has(id))
            .map((id) => names.get(id) ?? "Nepoznat sastojak")
            .sort((left, right) => left.localeCompare(right, "sr-Latn")),
        })
      if (++scanned >= SUGGESTION_SCAN) break
    }
    ranked.sort(
      (left, right) =>
        right.matched / right.total - left.matched / left.total ||
        left.missing.length - right.missing.length ||
        left.recipe.title.localeCompare(right.recipe.title, "sr-Latn"),
    )

    return {
      items: await Promise.all(
        ranked.slice(offset, offset + limit).map(async ({ recipe, matched, total, missing }) => ({
          recipeId: recipe._id,
          title: recipe.title,
          imageUrl: await recipeImageUrl(ctx, recipe),
          matchedCount: matched,
          totalCount: total,
          matchPercent: Math.round((100 * matched) / total),
          missingIngredients: missing,
        })),
      ),
      hasMore: ranked.length > offset + limit,
      incomplete,
    }
  },
})
