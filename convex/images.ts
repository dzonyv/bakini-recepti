import { ConvexError, v } from "convex/values"

import { internal } from "./_generated/api"
import type { Doc, Id } from "./_generated/dataModel"
import { httpAction, internalMutation, mutation, type MutationCtx } from "./_generated/server"
import { fail, requireUser, type ErrorCode } from "./lib/access"
import { IMAGE_TYPES, MAX_IMAGE_BYTES, readAtMost, REJECTED_IMAGE_MESSAGE, sniffImageType } from "./lib/imageFile"

const HOUR_MS = 60 * 60 * 1000

const DAY_MS = 24 * HOUR_MS

// Uploads that never got attached to a recipe are deleted after this long.
const ORPHAN_AGE_MS = DAY_MS

// Files checked per cleanup run. Each check reads at most one recipe through `by_image`, and a
// Convex document is at most 1 MB, so a run stays below the 16 MiB read limit whatever the
// recipes hold.
const CLEANUP_BATCH = 10

// Photo uploads a member may make: one per photo save, retries included. A member who enters a
// pile of old family recipes in one sitting stays well inside these; a stolen account or a script
// does not get far. Convex environment variables replace the defaults without a redeploy.
export const UPLOAD_DEFAULTS = {
  perUserPerHour: 20,
  perUserPerDay: 60,
  globalPerDay: 300,
}

function limit(name: string, fallback: number) {
  const value = Number(process.env[name])
  return Number.isInteger(value) && value > 0 ? value : fallback
}

async function ownRecipe(ctx: MutationCtx, user: Doc<"users">, recipeId: Id<"recipes">) {
  const recipe = await ctx.db.get(recipeId)
  // Someone else's recipe looks the same as a missing one.
  if (!recipe || recipe.ownerId !== user._id) fail("NOT_FOUND", "Recept ne postoji.")
  return recipe
}

/**
 * Checks the account, the recipe and the quotas before the upload's bytes are read, and counts
 * the upload against the member's hourly and daily quota and the family's daily quota.
 */
export const reserveUpload = internalMutation({
  args: { recipeId: v.string() },
  handler: async (ctx, args): Promise<Id<"recipes">> => {
    const user = await requireUser(ctx)
    const recipeId = ctx.db.normalizeId("recipes", args.recipeId)
    if (!recipeId) fail("NOT_FOUND", "Recept ne postoji.")
    await ownRecipe(ctx, user, recipeId)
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
    return recipeId
  },
})

/** Attaches a stored photo to the caller's recipe, replacing and deleting the previous one. */
export const attachUpload = internalMutation({
  args: { recipeId: v.id("recipes"), storageId: v.id("_storage") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx)
    const recipe = await ownRecipe(ctx, user, args.recipeId)
    if (recipe.imageId && recipe.imageId !== args.storageId) await ctx.storage.delete(recipe.imageId)
    await ctx.db.patch(recipe._id, { imageId: args.storageId, imageUrl: null })
  },
})

// Tokens travel in the Authorization header, never in cookies, so any origin may call; the
// token decides who the caller is.
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type",
  "Access-Control-Max-Age": "86400",
}

const STATUS: Partial<Record<ErrorCode, number>> = {
  UNAUTHENTICATED: 401,
  NOT_REGISTERED: 403,
  ACCOUNT_PENDING: 403,
  ACCOUNT_DISABLED: 403,
  NOT_FOUND: 404,
  UPLOAD_LIMIT: 429,
}

function reply(status: number, code?: ErrorCode, message?: string) {
  if (!code) return new Response(null, { status, headers: CORS })
  return new Response(JSON.stringify({ code, message }), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  })
}

function failure(error: unknown) {
  if (error instanceof ConvexError) {
    const { code, message } = error.data as { code: ErrorCode; message: string }
    return reply(STATUS[code] ?? 400, code, message)
  }
  throw error
}

/**
 * Receives one recipe photo (`POST /images/upload?recipeId=…`, the Clerk token for Convex as
 * bearer token). Checks the account, the recipe, the quota, the declared and actual type and the
 * size before anything reaches storage, then attaches the photo.
 */
export const uploadRecipeImage = httpAction(async (ctx, request) => {
  if (!(await ctx.auth.getUserIdentity())) return reply(401, "UNAUTHENTICATED", "Prijavite se.")
  const type = (request.headers.get("Content-Type") ?? "").split(";")[0].trim().toLowerCase()
  if (!IMAGE_TYPES.includes(type)) return reply(415, "VALIDATION_FAILED", REJECTED_IMAGE_MESSAGE)
  if (Number(request.headers.get("Content-Length")) > MAX_IMAGE_BYTES)
    return reply(413, "VALIDATION_FAILED", REJECTED_IMAGE_MESSAGE)
  let recipeId: Id<"recipes">
  try {
    recipeId = await ctx.runMutation(internal.images.reserveUpload, {
      recipeId: new URL(request.url).searchParams.get("recipeId") ?? "",
    })
  } catch (error) {
    return failure(error)
  }
  const bytes = await readAtMost(request.body, MAX_IMAGE_BYTES)
  if (!bytes) return reply(413, "VALIDATION_FAILED", REJECTED_IMAGE_MESSAGE)
  if (sniffImageType(bytes) !== type) return reply(415, "VALIDATION_FAILED", REJECTED_IMAGE_MESSAGE)
  const storageId = await ctx.storage.store(new Blob([bytes], { type }))
  try {
    await ctx.runMutation(internal.images.attachUpload, { recipeId, storageId })
  } catch (error) {
    // Actions are not transactional: the stored file is removed by hand.
    await ctx.storage.delete(storageId)
    return failure(error)
  }
  return reply(204)
})

/** The browser's CORS check before an upload from the app's own origin. */
export const uploadPreflight = httpAction(async () => reply(204))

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
 * Deletes stored files that no recipe references and that are older than a day (uploads made
 * through the earlier upload URLs, or an attach that failed after storing). Starts daily from
 * `crons.ts`; each run checks one page of files through the `by_image` index and schedules the
 * next page until every file is checked.
 */
export const cleanupOrphans = internalMutation({
  args: {
    cutoff: v.optional(v.number()),
    cursor: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<number> => {
    // The first run fixes the cutoff, so every page of one cleanup continues the same query.
    const cutoff = args.cutoff ?? Date.now() - ORPHAN_AGE_MS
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
    if (!files.isDone)
      await ctx.scheduler.runAfter(0, internal.images.cleanupOrphans, { cutoff, cursor: files.continueCursor })
    return deleted
  },
})

// Quota rows deleted per run; small documents, so a run stays far below Convex's limits.
const QUOTA_CLEANUP_BATCH = 1000

/**
 * Deletes upload quota rows older than two days. Starts daily from `crons.ts` and runs again
 * while it finds a full batch, so a raised family quota cannot leave rows piling up.
 */
export const forgetOldUploads = internalMutation({
  args: {},
  handler: async (ctx): Promise<number> => {
    const old = await ctx.db
      .query("imageUploads")
      .withIndex("by_at", (q) => q.lt("at", Date.now() - 2 * DAY_MS))
      .take(QUOTA_CLEANUP_BATCH)
    for (const row of old) await ctx.db.delete(row._id)
    if (old.length === QUOTA_CLEANUP_BATCH) await ctx.scheduler.runAfter(0, internal.images.forgetOldUploads, {})
    return old.length
  },
})
