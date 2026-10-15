import { v } from "convex/values"

import type { Doc, Id } from "./_generated/dataModel"
import { internalMutation, mutation, type MutationCtx } from "./_generated/server"
import { fail, requireUser } from "./lib/access"

// The browser re-encodes photos before upload (stripping EXIF and GPS data, applying the
// orientation and shrinking large ones); the server still checks type and size.
export const MAX_IMAGE_BYTES = 5_000_000

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"]

// Uploads that never got attached to a recipe are deleted after this long.
const ORPHAN_AGE_MS = 24 * 60 * 60 * 1000

const CLEANUP_BATCH = 200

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

/** A short-lived URL the browser posts one photo to; the result is a storage id. */
export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    await requireUser(ctx)
    return await ctx.storage.generateUploadUrl()
  },
})

/** Attaches an uploaded photo to the caller's recipe, replacing and deleting the previous one. */
export const setRecipeImage = mutation({
  args: { recipeId: v.id("recipes"), storageId: v.id("_storage") },
  handler: async (ctx, args) => {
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
    // A failing mutation rolls back everything, including a delete, so a rejected upload stays
    // unattached and the daily cleanup removes it.
    if (!isAcceptedImage(file.contentType, file.size))
      fail("VALIDATION_FAILED", "Slika mora biti JPEG, PNG ili WebP do 5 MB.")
    if (recipe.imageId && recipe.imageId !== args.storageId) await ctx.storage.delete(recipe.imageId)
    await ctx.db.patch(recipe._id, { imageId: args.storageId, imageUrl: null })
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
 * Deletes uploads that no recipe references and that are older than a day (rejected, failed
 * or abandoned attach steps). Runs daily from `crons.ts`.
 */
export const cleanupOrphans = internalMutation({
  args: {},
  handler: async (ctx) => {
    const used = new Set<Id<"_storage">>()
    for await (const recipe of ctx.db.query("recipes")) if (recipe.imageId) used.add(recipe.imageId)
    const cutoff = Date.now() - ORPHAN_AGE_MS
    let deleted = 0
    for await (const file of ctx.db.system.query("_storage")) {
      if (file._creationTime >= cutoff || used.has(file._id)) continue
      await ctx.storage.delete(file._id)
      if (++deleted >= CLEANUP_BATCH) break
    }
    return deleted
  },
})
