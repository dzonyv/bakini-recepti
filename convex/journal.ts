import { v } from "convex/values"

import { internal } from "./_generated/api"
import { internalMutation, mutation, query } from "./_generated/server"
import { fail, requireUser } from "./lib/access"
import { DAY_MS, dayIn, parseDay } from "./lib/day"

const MAX_NOTE = 2000

/** Cooking dates shown per recipe; the count stops here too. */
const MAX_HISTORY = 100

/** The caller's own history and note for a recipe; nobody else ever sees them. */
export const forRecipe = query({
  args: { recipeId: v.id("recipes") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx)
    const cooked = await ctx.db
      .query("cooked")
      .withIndex("by_user_recipe_at", (q) => q.eq("userId", user._id).eq("recipeId", args.recipeId))
      .order("desc")
      .take(MAX_HISTORY)
    const note = await ctx.db
      .query("recipeNotes")
      .withIndex("by_user_recipe", (q) => q.eq("userId", user._id).eq("recipeId", args.recipeId))
      .unique()
    return {
      cooked: cooked.map((entry) => ({ id: entry._id, at: entry.at, day: entry.day ?? null })),
      note: note?.text ?? "",
    }
  },
})

/** The family's time zone, for entries whose day the browser did not send. */
const DEFAULT_TIME_ZONE = "Europe/Belgrade"

/**
 * "Skuvao/la sam danas": records that the caller cooked the recipe on `day`, their own local
 * date. Once per day: asking again returns the day's existing entry. Without `day` (a browser
 * still running an older version of the app) the family's time zone decides the day.
 */
export const markCooked = mutation({
  args: { recipeId: v.id("recipes"), day: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx)
    if (!(await ctx.db.get(args.recipeId))) fail("NOT_FOUND", "Recept ne postoji.")
    const now = Date.now()
    const day = args.day ?? dayIn(now, DEFAULT_TIME_ZONE)
    // A local day is at most one day from the server's UTC day, in any time zone.
    if (Math.abs(parseDay(day) - parseDay(new Date(now).toISOString().slice(0, 10))) > DAY_MS)
      fail("VALIDATION_FAILED", "Može se zabeležiti samo današnji dan.")
    const existing = await ctx.db
      .query("cooked")
      .withIndex("by_user_recipe_day", (q) => q.eq("userId", user._id).eq("recipeId", args.recipeId).eq("day", day))
      .first()
    if (existing) return existing._id
    return await ctx.db.insert("cooked", { userId: user._id, recipeId: args.recipeId, at: now, day })
  },
})

/** Removes one entry of the caller's history (e.g. a tap by mistake). */
export const removeCooked = mutation({
  args: { id: v.id("cooked") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx)
    const entry = await ctx.db.get(args.id)
    if (!entry || entry.userId !== user._id) fail("NOT_FOUND", "Zapis ne postoji.")
    await ctx.db.delete(args.id)
  },
})

/** Saves the caller's note on a recipe; an empty note is deleted. */
export const saveNote = mutation({
  args: { recipeId: v.id("recipes"), text: v.string() },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx)
    const text = args.text.trim()
    if (text.length > MAX_NOTE) fail("VALIDATION_FAILED", `Beleška može imati najviše ${MAX_NOTE} znakova.`)
    if (!(await ctx.db.get(args.recipeId))) fail("NOT_FOUND", "Recept ne postoji.")
    const existing = await ctx.db
      .query("recipeNotes")
      .withIndex("by_user_recipe", (q) => q.eq("userId", user._id).eq("recipeId", args.recipeId))
      .unique()
    if (!text) {
      if (existing) await ctx.db.delete(existing._id)
      return
    }
    if (existing) await ctx.db.patch(existing._id, { text })
    else await ctx.db.insert("recipeNotes", { userId: user._id, recipeId: args.recipeId, text })
  },
})

/**
 * One-time migration: gives every older "Skuvao/la sam" entry its day in `timeZone` (the
 * family's, Europe/Belgrade by default) and removes repeated entries of the same member, recipe
 * and day, keeping the earliest. Runs in batches and schedules itself until done; run it once
 * per deployment from the Convex dashboard.
 */
export const backfillCookedDays = internalMutation({
  args: { timeZone: v.optional(v.string()), cursor: v.optional(v.union(v.string(), v.null())) },
  handler: async (ctx, args) => {
    const timeZone = args.timeZone ?? DEFAULT_TIME_ZONE
    const page = await ctx.db.query("cooked").paginate({ numItems: 200, cursor: args.cursor ?? null })
    let removed = 0
    for (const entry of page.page) {
      const day = entry.day ?? dayIn(entry.at, timeZone)
      const first = await ctx.db
        .query("cooked")
        .withIndex("by_user_recipe_day", (q) => q.eq("userId", entry.userId).eq("recipeId", entry.recipeId).eq("day", day))
        .first()
      if (first && first._id !== entry._id) {
        await ctx.db.delete(entry._id)
        removed++
      } else if (!entry.day) await ctx.db.patch(entry._id, { day })
    }
    if (!page.isDone)
      await ctx.scheduler.runAfter(0, internal.journal.backfillCookedDays, { timeZone, cursor: page.continueCursor })
    return { checked: page.page.length, removed, done: page.isDone }
  },
})
