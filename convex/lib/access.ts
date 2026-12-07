import { ConvexError } from "convex/values"

import type { Doc } from "../_generated/dataModel"
import type { MutationCtx, QueryCtx } from "../_generated/server"

export type ErrorCode =
  | "UNAUTHENTICATED"
  | "NOT_REGISTERED"
  | "ACCOUNT_PENDING"
  | "ACCOUNT_DISABLED"
  | "NOT_FOUND"
  | "VALIDATION_FAILED"
  | "VERSION_CONFLICT"
  | "FORBIDDEN"
  | "CONFLICT"
  | "RECIPE_LIMIT"
  | "AI_NOT_A_RECIPE"
  | "AI_INVALID_RESULT"
  | "AI_LIMIT"
  | "AI_UNAVAILABLE"
  | "AI_TIMEOUT"
  | "UPLOAD_LIMIT"

export function fail(code: ErrorCode, message: string): never {
  throw new ConvexError({ code, message })
}

/** The signed-in, approved account. Every family-data function starts here. */
export async function requireUser(ctx: QueryCtx | MutationCtx): Promise<Doc<"users">> {
  const identity = await ctx.auth.getUserIdentity()
  if (!identity) fail("UNAUTHENTICATED", "Prijavite se.")
  const user = await ctx.db
    .query("users")
    .withIndex("by_token", (q) => q.eq("tokenIdentifier", identity.tokenIdentifier))
    .unique()
  if (!user) fail("NOT_REGISTERED", "Nalog još nije povezan sa aplikacijom.")
  if (user.status === "PENDING") fail("ACCOUNT_PENDING", "Nalog čeka odobrenje administratora.")
  if (user.status !== "ACTIVE") fail("ACCOUNT_DISABLED", "Nalog je onemogućen.")
  return user
}

/** An approved administrator; everyone else gets FORBIDDEN. */
export async function requireAdmin(ctx: QueryCtx | MutationCtx): Promise<Doc<"users">> {
  const user = await requireUser(ctx)
  if (user.role !== "ADMIN") fail("FORBIDDEN", "Ova radnja je dostupna samo administratoru.")
  return user
}
