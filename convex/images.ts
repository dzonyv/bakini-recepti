import { v } from "convex/values"

import { internal } from "./_generated/api"
import type { Doc, Id } from "./_generated/dataModel"
import { internalMutation, mutation, type MutationCtx } from "./_generated/server"
import { fail, requireUser } from "./lib/access"

// The browser re-encodes photos before upload (stripping EXIF and GPS data, applying the
// orientation and shrinking large ones); the server still checks type and size.
export const MAX_IMAGE_BYTES = 5_000_000

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"]

const REJECTED_MESSAGE = "Slika mora biti JPEG, PNG ili WebP do 5 MB."

const HOUR_MS = 60 * 60 * 1000

const DAY_MS = 24 * HOUR_MS

// Uploads that never got attached to a recipe are deleted after this long.
const ORPHAN_AGE_MS = DAY_MS

// Files checked per cleanup run. Each check reads at most one recipe through `by_image`, so a
// run stays far below Convex's read limits even with long recipes.
const CLEANUP_BATCH = 100

// A cleanup continues in new runs while files are left; this caps one night's work at
// 20 000 files, and the rest waits for the next night.
const MAX_CLEANUP_RUNS = 200

// Upload URLs a member may request: one per photo save, retries included. A member who enters
// a pile of old family recipes in one sitting stays well inside these; a stolen account or a
// script does not get far. Convex environment variables replace the defaults without a redeploy.
export const UPLOAD_DEFAULTS = {
  perUserPerHour: 20,
  perUserPerDay: 60,
  globalPerDay: 300,
}

function limit(name: string, fallback: number) {
  const value = Number(process.env[name])
  return Number.isInteger(value) && value > 0 ? value : fallback
}

/**
 * The declared type comes from the uploading browser, so this is a sanity check rather than a
 * guarantee; the size limit always applies.
 */
export function isAcceptedImage(contentType: string | undefined, size: number) {
  return (contentType === undefined || IMAGE_TYPES.includes(contentType)) && size > 0 && size <= MAX_IMAGE_BYTES
}

async function ownRecipe(ctx: MutationCtx, user: Doc<"users">, recipeId: Id<"recipes">) {
  const recipe = await ctx.db.get(recipeId)
  // Someone else's recipe looks the same as a missing one.
  if (!recipe || recipe.ownerId !== user._id) fail("NOT_FOUND", "Recept ne postoji.")
  return recipe
}

/**
 * A short-lived URL the browser posts one photo to; the result is a storage id. Counts against
 * the member's hourly and daily quota and the family's daily quota.
 */
export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx)
    const now = Date.now()
    const perHour = limit("IMAGE_UPLOADS_PER_USER_PER_HOUR", UPLOAD_DEFAULTS.perUserPerHour)
    const perDay = limit("IMAGE_UPLOADS_PER_USER_PER_DAY", UPLOAD_DEFAULTS.perUserPerDay)
    const global = limit("IMAGE_UPLOADS_GLOBAL_PER_DAY", UPLOAD_DEFAULTS.globalPerDay)
    const lastHour = await ctx.db
      .query("imageUploads")
      .withIndex("by_user_at", (q) => q.eq("userId", user._id).gt("at", now - HOUR_MS))
      .take(perHour)
    if (lastHour.length >= perHour)
      fail("UPLOAD_LIMIT", `Poslali ste najviše fotografija za jedan sat (${perHour}). Pokušajte kasnije.`)
    const lastDay = await ctx.db
      .query("imageUploads")
      .withIndex("by_user_at", (q) => q.eq("userId", user._id).gt("at", now - DAY_MS))
      .take(perDay)
    if (lastDay.length >= perDay)
      fail("UPLOAD_LIMIT", `Poslali ste najviše fotografija za jedan dan (${perDay}). Pokušajte sutra.`)
    const everyone = await ctx.db
      .query("imageUploads")
      .withIndex("by_at", (q) => q.gt("at", now - DAY_MS))
      .take(global)
    if (everyone.length >= global)
      fail("UPLOAD_LIMIT", "Dnevni broj fotografija za celu porodicu je potrošen. Pokušajte sutra.")
    await ctx.db.insert("imageUploads", { userId: user._id, at: now })
    return await ctx.storage.generateUploadUrl()
  },
})

/**
 * Attaches an uploaded photo to the caller's recipe, replacing and deleting the previous one.
 * Returns null, or the reason when the file is not an accepted photo.
 */
export const setRecipeImage = mutation({
  args: { recipeId: v.id("recipes"), storageId: v.id("_storage") },
  handler: async (ctx, args): Promise<{ code: "VALIDATION_FAILED"; message: string } | null> => {
    const user = await requireUser(ctx)
    const recipe = await ownRecipe(ctx, user, args.recipeId)
    const file = await ctx.db.system.get(args.storageId)
    if (!file) fail("NOT_FOUND", "Slika nije pronađena. Pošaljite je ponovo.")
    // A photo belongs to one recipe: attaching another recipe's photo would let a later
    // replacement or removal here delete it there.
    const holder = await ctx.db
      .query("recipes")
      .withIndex("by_image", (q) => q.eq("imageId", args.storageId))
      .first()
    if (holder && holder._id !== recipe._id) fail("NOT_FOUND", "Slika nije pronađena. Pošaljite je ponovo.")
    if (!isAcceptedImage(file.contentType, file.size)) {
      // A failing mutation would roll the delete back too, so the rejection is returned rather
      // than thrown and the file goes now instead of with the daily cleanup.
      if (!holder) await ctx.storage.delete(args.storageId)
      return { code: "VALIDATION_FAILED", message: REJECTED_MESSAGE }
    }
    if (recipe.imageId && recipe.imageId !== args.storageId) await ctx.storage.delete(recipe.imageId)
    await ctx.db.patch(recipe._id, { imageId: args.storageId, imageUrl: null })
    return null
  },
})

export const removeRecipeImage = mutation({
  args: { recipeId: v.id("recipes") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx)
    const recipe = await ownRecipe(ctx, user, args.recipeId)
    if (recipe.imageId) await ctx.storage.delete(recipe.imageId)
    await ctx.db.patch(recipe._id, { imageId: undefined, imageUrl: null })
  },
})

/**
 * Deletes uploads that no recipe references and that are older than a day (failed or abandoned
 * attach steps, uploads never attached). Starts daily from `crons.ts`; each run checks one page of
 * files through the `by_image` index and schedules the next page while files are left.
 */
export const cleanupOrphans = internalMutation({
  args: {
    cutoff: v.optional(v.number()),
    cursor: v.optional(v.string()),
    run: v.optional(v.number()),
  },
  handler: async (ctx, args): Promise<number> => {
    // The first run fixes the cutoff, so every page of one cleanup continues the same query.
    const cutoff = args.cutoff ?? Date.now() - ORPHAN_AGE_MS
    const run = args.run ?? 1
    const files = await ctx.db.system
      .query("_storage")
      .withIndex("by_creation_time", (q) => q.lt("_creationTime", cutoff))
      .paginate({ cursor: args.cursor ?? null, numItems: CLEANUP_BATCH })
    let deleted = 0
    for (const file of files.page) {
      const holder = await ctx.db
        .query("recipes")
        .withIndex("by_image", (q) => q.eq("imageId", file._id))
        .first()
      if (holder) continue
      await ctx.storage.delete(file._id)
      deleted++
    }
    if (!files.isDone) {
      if (run < MAX_CLEANUP_RUNS)
        await ctx.scheduler.runAfter(0, internal.images.cleanupOrphans, {
          cutoff,
          cursor: files.continueCursor,
          run: run + 1,
        })
      else console.warn(`Image cleanup stopped after ${run} runs; the rest waits for the next night.`)
    }
    return deleted
  },
})

/** Deletes upload quota rows older than two days. Runs daily from `crons.ts`. */
export const forgetOldUploads = internalMutation({
  args: {},
  handler: async (ctx) => {
    const old = await ctx.db
      .query("imageUploads")
      .withIndex("by_at", (q) => q.lt("at", Date.now() - 2 * DAY_MS))
      .take(1000)
    for (const row of old) await ctx.db.delete(row._id)
    return old.length
  },
})
