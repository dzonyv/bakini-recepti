import { v } from "convex/values"

import type { Doc } from "./_generated/dataModel"
import { mutation, query } from "./_generated/server"
import { fail, requireUser } from "./lib/access"
import { DAY_MS, parseDay } from "./lib/day"
import { MAX_SERVINGS } from "./lib/quantity"
import { recipeImageUrl } from "./lib/recipeImage"
import { addRecipeToShopping } from "./lib/shopping"

const MAX_PER_DAY = 6

function weekDays(start: string) {
  const first = parseDay(start)
  return Array.from({ length: 7 }, (_, index) => new Date(first + index * DAY_MS).toISOString().slice(0, 10))
}

function checkServings(servings: number) {
  if (!Number.isInteger(servings) || servings < 1 || servings > MAX_SERVINGS)
    fail("VALIDATION_FAILED", `Broj porcija mora biti od 1 do ${MAX_SERVINGS}.`)
}

/**
 * Servings a menu entry is planned for: its own, or the recipe's for an entry planned before
 * servings were kept. Like the recipe page, a recipe saved for more than 99 counts as 99.
 */
function plannedServings(entry: Doc<"mealPlan">, recipe: Doc<"recipes">) {
  return Math.min(entry.servings ?? recipe.servings, MAX_SERVINGS)
}

/** The caller's menu for the seven days from `start`, with each planned recipe's title, photo and servings. */
export const week = query({
  args: { start: v.string() },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx)
    const days = weekDays(args.start)
    const entries = await ctx.db
      .query("mealPlan")
      .withIndex("by_user_day", (q) => q.eq("userId", user._id).gte("day", days[0]).lte("day", days[6]))
      .take(7 * MAX_PER_DAY)
    const planned = await Promise.all(
      entries.map(async (entry) => {
        const recipe = await ctx.db.get(entry.recipeId)
        return recipe
          ? {
              id: entry._id,
              day: entry.day,
              recipeId: recipe._id,
              title: recipe.title,
              imageUrl: await recipeImageUrl(ctx, recipe),
              servings: plannedServings(entry, recipe),
            }
          : null
      }),
    )
    return days.map((day) => ({
      day,
      entries: planned.filter((entry): entry is NonNullable<typeof entry> => entry !== null && entry.day === day),
    }))
  },
})

/**
 * Plans a recipe on a day for `servings`, or for the recipe's own servings when they are left
 * out. Planning the same recipe twice on one day keeps one entry; new servings replace the old.
 */
export const add = mutation({
  args: { day: v.string(), recipeId: v.id("recipes"), servings: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx)
    parseDay(args.day)
    if (args.servings !== undefined) checkServings(args.servings)
    if (!(await ctx.db.get(args.recipeId))) fail("NOT_FOUND", "Recept ne postoji.")
    const sameDay = await ctx.db
      .query("mealPlan")
      .withIndex("by_user_day", (q) => q.eq("userId", user._id).eq("day", args.day))
      .take(MAX_PER_DAY + 1)
    const existing = sameDay.find((entry) => entry.recipeId === args.recipeId)
    if (existing) {
      if (args.servings !== undefined && args.servings !== existing.servings)
        await ctx.db.patch(existing._id, { servings: args.servings })
      return existing._id
    }
    if (sameDay.length >= MAX_PER_DAY)
      fail("CONFLICT", `Za jedan dan može se planirati najviše ${MAX_PER_DAY} recepata.`)
    return await ctx.db.insert("mealPlan", {
      userId: user._id,
      day: args.day,
      recipeId: args.recipeId,
      ...(args.servings === undefined ? {} : { servings: args.servings }),
    })
  },
})

/** Changes how many servings a planned recipe is for. */
export const setServings = mutation({
  args: { id: v.id("mealPlan"), servings: v.number() },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx)
    const entry = await ctx.db.get(args.id)
    if (!entry || entry.userId !== user._id) fail("NOT_FOUND", "Recept nije u jelovniku.")
    checkServings(args.servings)
    await ctx.db.patch(args.id, { servings: args.servings })
  },
})

export const remove = mutation({
  args: { id: v.id("mealPlan") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx)
    const entry = await ctx.db.get(args.id)
    if (!entry || entry.userId !== user._id) fail("NOT_FOUND", "Recept nije u jelovniku.")
    await ctx.db.delete(args.id)
  },
})

/**
 * Every recipe planned in the week goes on the shopping list for the servings planned on its day;
 * an entry planned before servings were kept uses the recipe's own.
 */
export const addWeekToShopping = mutation({
  args: { start: v.string() },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx)
    const days = weekDays(args.start)
    const entries = await ctx.db
      .query("mealPlan")
      .withIndex("by_user_day", (q) => q.eq("userId", user._id).gte("day", days[0]).lte("day", days[6]))
      .take(7 * MAX_PER_DAY)
    let added = 0
    let recipes = 0
    const skipped = new Set<string>()
    for (const entry of entries) {
      const recipe = await ctx.db.get(entry.recipeId)
      if (!recipe) continue
      const result = await addRecipeToShopping(ctx, user._id, recipe, plannedServings(entry, recipe))
      added += result.added
      recipes++
      for (const name of result.skipped) skipped.add(name)
    }
    return { added, recipes, skipped: [...skipped] }
  },
})
