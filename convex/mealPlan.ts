import { v } from "convex/values"

import { mutation, query } from "./_generated/server"
import { fail, requireUser } from "./lib/access"
import { recipeImageUrl } from "./lib/recipeImage"
import { addRecipeToShopping } from "./lib/shopping"

const MAX_PER_DAY = 6

const DAY_MS = 24 * 60 * 60 * 1000

/** A calendar day as "YYYY-MM-DD", validated; returns its UTC midnight. */
function parseDay(day: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day)
  const time = match ? Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])) : NaN
  if (!match || Number.isNaN(time) || new Date(time).toISOString().slice(0, 10) !== day || Number(match[1]) < 2000 || Number(match[1]) > 2100)
    fail("VALIDATION_FAILED", "Datum nije ispravan.")
  return time
}

function weekDays(start: string) {
  const first = parseDay(start)
  return Array.from({ length: 7 }, (_, index) => new Date(first + index * DAY_MS).toISOString().slice(0, 10))
}

/** The caller's menu for the seven days from `start`, with each planned recipe's title and photo. */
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

/** Plans a recipe on a day; planning the same recipe twice on one day changes nothing. */
export const add = mutation({
  args: { day: v.string(), recipeId: v.id("recipes") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx)
    parseDay(args.day)
    if (!(await ctx.db.get(args.recipeId))) fail("NOT_FOUND", "Recept ne postoji.")
    const sameDay = await ctx.db
      .query("mealPlan")
      .withIndex("by_user_day", (q) => q.eq("userId", user._id).eq("day", args.day))
      .take(MAX_PER_DAY + 1)
    const existing = sameDay.find((entry) => entry.recipeId === args.recipeId)
    if (existing) return existing._id
    if (sameDay.length >= MAX_PER_DAY) fail("CONFLICT", `Za jedan dan može se planirati najviše ${MAX_PER_DAY} recepata.`)
    return await ctx.db.insert("mealPlan", { userId: user._id, day: args.day, recipeId: args.recipeId })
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

/** Every recipe planned in the week goes on the shopping list, at its own number of servings. */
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
      const result = await addRecipeToShopping(ctx, user._id, recipe, recipe.servings)
      added += result.added
      recipes++
      for (const name of result.skipped) skipped.add(name)
    }
    return { added, recipes, skipped: [...skipped] }
  },
})
