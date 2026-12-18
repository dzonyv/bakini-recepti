import { v } from "convex/values"

import type { Doc, Id } from "./_generated/dataModel"
import { internalMutation, mutation, query, type QueryCtx } from "./_generated/server"
import { fail, requireUser } from "./lib/access"
import { recipeImageUrl } from "./lib/recipeImage"

/** How long a shared link opens without an account; sharing the recipe again starts it anew. */
export const SHARE_DAYS = 30
const DAY_MS = 24 * 60 * 60 * 1000
/**
 * The app reuses the active link, so a recipe has more than one only after simultaneous shares or
 * when a new link replaced one in its last week.
 */
export const MAX_SHARES_PER_RECIPE = 10
/** 16 random bytes in base64url. */
const TOKEN = /^[A-Za-z0-9_-]{22}$/

/** A link works until it expires, and only while the member who made it has an active account. */
async function works(ctx: QueryCtx, share: Doc<"recipeShares">) {
  return share.expiresAt > Date.now() && (await ctx.db.get(share.createdBy))?.status === "ACTIVE"
}

async function sharesOf(ctx: QueryCtx, recipeId: Id<"recipes">) {
  return await ctx.db
    .query("recipeShares")
    .withIndex("by_recipe", (q) => q.eq("recipeId", recipeId))
    .take(MAX_SHARES_PER_RECIPE)
}

/** Whoever made the link, the recipe's author and administrators may stop it. */
function mayStop(user: Doc<"users">, recipe: Doc<"recipes">, share: Doc<"recipeShares">) {
  return user.role === "ADMIN" || recipe.ownerId === user._id || share.createdBy === user._id
}

/**
 * The recipe's working link, if it has one. With several, the one this member may stop comes
 * first, so nobody is left without a way to stop a link they made. Among equals the one that
 * lasts longest wins: the app replaces a link about to expire, and must get the new one next time.
 */
export const active = query({
  args: { recipeId: v.string() },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx)
    const id = ctx.db.normalizeId("recipes", args.recipeId)
    const recipe = id && (await ctx.db.get(id))
    if (!recipe) return null
    let found: { token: string; expiresAt: number; canStop: boolean } | null = null
    for (const share of await sharesOf(ctx, recipe._id)) {
      if (!(await works(ctx, share))) continue
      const canStop = mayStop(user, recipe, share)
      if (!found || (canStop === found.canStop ? share.expiresAt > found.expiresAt : canStop))
        found = { token: share.token, expiresAt: share.expiresAt, canStop }
    }
    return found
  },
})

/**
 * Makes the link work for SHARE_DAYS from now. The browser chooses the token, because a phone
 * opens its share menu only right after the tap, before a server answer could arrive. Every
 * active member may share every recipe, as everyone may already read and print it.
 */
export const create = mutation({
  args: { recipeId: v.id("recipes"), token: v.string(), mode: v.union(v.literal("create"), v.literal("renew")) },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx)
    if (!TOKEN.test(args.token)) fail("VALIDATION_FAILED", "Link za deljenje nije ispravan. Pokušajte ponovo.")
    const recipe = await ctx.db.get(args.recipeId)
    if (!recipe) fail("NOT_FOUND", "Recept ne postoji.")
    const expiresAt = Date.now() + SHARE_DAYS * DAY_MS

    const same = await ctx.db
      .query("recipeShares")
      .withIndex("by_token", (q) => q.eq("token", args.token))
      .unique()
    // A queued renewal can arrive after stop deleted the link. Never insert on renewal.
    if (args.mode === "renew") {
      if (!same || same.recipeId !== recipe._id || !(await works(ctx, same)))
        fail("CONFLICT", "Link više ne važi. Podelite recept ponovo.")
      await ctx.db.patch(same._id, { expiresAt })
      return
    }
    if (same) fail("CONFLICT", "Link za deljenje je zauzet. Pokušajte ponovo.")

    let working = 0
    for (const share of await sharesOf(ctx, recipe._id)) {
      if (await works(ctx, share)) working++
      else await ctx.db.delete(share._id)
    }
    if (working >= MAX_SHARES_PER_RECIPE)
      fail("CONFLICT", "Recept već ima previše linkova. Prekinite deljenje, pa pokušajte ponovo.")
    await ctx.db.insert("recipeShares", { recipeId: recipe._id, token: args.token, createdBy: user._id, expiresAt })
  },
})

/**
 * Stops the recipe's links the caller may stop; they no longer open without an account. Says
 * whether another member's link still works.
 */
export const stop = mutation({
  args: { recipeId: v.id("recipes") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx)
    const recipe = await ctx.db.get(args.recipeId)
    if (!recipe) fail("NOT_FOUND", "Recept ne postoji.")
    const shares = await sharesOf(ctx, recipe._id)
    const own = shares.filter((share) => mayStop(user, recipe, share))
    if (shares.length > 0 && own.length === 0)
      fail("FORBIDDEN", "Deljenje može da prekine onaj ko je podelio recept, autor recepta ili administrator.")
    for (const share of own) await ctx.db.delete(share._id)
    for (const share of shares) if (!own.includes(share) && (await works(ctx, share))) return { stillShared: true }
    return { stillShared: false }
  },
})

/**
 * The shared recipe, for anyone with the link: the only function that returns family data without
 * an account (ADR 0024). It names every field it returns, so a new recipe field stays private
 * until added here; members' names, notes and ids are left out. An unknown, expired or stopped
 * link and a deleted recipe all read as null.
 */
export const open = query({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    if (!TOKEN.test(args.token)) return null
    const share = await ctx.db
      .query("recipeShares")
      .withIndex("by_token", (q) => q.eq("token", args.token))
      .unique()
    if (!share || !(await works(ctx, share))) return null
    const recipe = await ctx.db.get(share.recipeId)
    if (!recipe) return null

    const [category, imageUrl, ingredients] = await Promise.all([
      ctx.db.get(recipe.categoryId),
      recipeImageUrl(ctx, recipe),
      Promise.all(
        recipe.ingredients.map(async (line, index) => ({
          name: (await ctx.db.get(line.ingredientId))?.name ?? "Nepoznat sastojak",
          quantity: line.quantity,
          unit: line.unit,
          note: line.note,
          position: index + 1,
        })),
      ),
    ])
    return {
      title: recipe.title,
      origin: recipe.origin ?? null,
      category: category?.name ?? null,
      description: recipe.description,
      prepTimeMinutes: recipe.prepTimeMinutes,
      servings: recipe.servings,
      difficulty: recipe.difficulty,
      imageUrl,
      ingredients,
      steps: recipe.steps.map((instruction, index) => ({ position: index + 1, instruction })),
    }
  },
})

/** Deletes expired links. Runs daily from `crons.ts`. */
export const forgetExpired = internalMutation({
  args: {},
  handler: async (ctx) => {
    const old = await ctx.db
      .query("recipeShares")
      .withIndex("by_expires_at", (q) => q.lte("expiresAt", Date.now()))
      .take(1000)
    for (const share of old) await ctx.db.delete(share._id)
    return old.length
  },
})
