import { v } from "convex/values"

import { mutation } from "./_generated/server"
import { fail, requireUser } from "./lib/access"

/** Marks or unmarks a recipe as the caller's favorite. Idempotent in both directions. */
export const set = mutation({
  args: { recipeId: v.id("recipes"), favorite: v.boolean() },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx)
    if (!(await ctx.db.get(args.recipeId))) fail("NOT_FOUND", "Recept ne postoji.")
    const existing = await ctx.db
      .query("favorites")
      .withIndex("by_user_recipe", (q) => q.eq("userId", user._id).eq("recipeId", args.recipeId))
      .unique()
    if (args.favorite && !existing) await ctx.db.insert("favorites", { userId: user._id, recipeId: args.recipeId })
    if (!args.favorite && existing) await ctx.db.delete(existing._id)
    return args.favorite
  },
})
