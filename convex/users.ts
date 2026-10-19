import { v } from "convex/values"

import { internalMutation, mutation, query } from "./_generated/server"
import { fail } from "./lib/access"

const MAX_ACTIVE_ADMINS = 2

function sameEmail(left: string | undefined, right: string | undefined) {
  return !!left && !!right && left.trim().toLowerCase() === right.trim().toLowerCase()
}

/**
 * Links the signed-in Clerk account to an application user on first sign-in. New accounts wait
 * for administrator approval. The account whose verified e-mail equals ADMIN_EMAIL becomes the
 * administrator: Clerk verifies e-mail ownership, so nobody can claim that address first.
 */
export const ensure = mutation({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity()
    if (!identity) fail("UNAUTHENTICATED", "Prijavite se.")

    const email = identity.email ?? ""
    const displayName = (identity.name || identity.givenName || email.split("@")[0] || "Član porodice").slice(0, 120)
    const existing = await ctx.db
      .query("users")
      .withIndex("by_token", (q) => q.eq("tokenIdentifier", identity.tokenIdentifier))
      .unique()

    // Re-checked on every sign-in, so an account created before the token carried the e-mail
    // still becomes the administrator once it does. Disabled (banned) accounts are never promoted.
    const bootstrapAdmin =
      identity.emailVerified === true &&
      sameEmail(email, process.env.ADMIN_EMAIL) &&
      existing?.status !== "DISABLED" &&
      existing?.role !== "ADMIN" &&
      (
        await ctx.db
          .query("users")
          .withIndex("by_role_status", (q) => q.eq("role", "ADMIN").eq("status", "ACTIVE"))
          .collect()
      ).length < MAX_ACTIVE_ADMINS

    if (existing) {
      const changes = {
        ...(existing.email !== email || existing.displayName !== displayName ? { email, displayName } : {}),
        ...(bootstrapAdmin ? { role: "ADMIN" as const, status: "ACTIVE" as const } : {}),
      }
      if (Object.keys(changes).length > 0) await ctx.db.patch(existing._id, changes)
      return existing._id
    }

    return await ctx.db.insert("users", {
      tokenIdentifier: identity.tokenIdentifier,
      email,
      displayName,
      role: bootstrapAdmin ? "ADMIN" : "USER",
      status: bootstrapAdmin ? "ACTIVE" : "PENDING",
    })
  },
})

/** The signed-in account, or null before `ensure` has linked it. Never throws for pending users. */
export const me = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity()
    if (!identity) return null
    const user = await ctx.db
      .query("users")
      .withIndex("by_token", (q) => q.eq("tokenIdentifier", identity.tokenIdentifier))
      .unique()
    if (!user) return null
    return { id: user._id, email: user.email, displayName: user.displayName, role: user.role, status: user.status }
  },
})

/**
 * Approves a pending account from the Convex dashboard or CLI until the admin screen exists:
 * `npx convex run users:approveByEmail '{"email":"..."}'`.
 */
export const approveByEmail = internalMutation({
  args: { email: v.string() },
  handler: async (ctx, { email }) => {
    const users = await ctx.db.query("users").collect()
    const user = users.find(
      (candidate) => sameEmail(candidate.email, email) && !candidate.tokenIdentifier.startsWith("seed:"),
    )
    if (!user) fail("NOT_FOUND", "Nalog sa tom adresom ne postoji.")
    if (user.status === "PENDING") await ctx.db.patch(user._id, { status: "ACTIVE" })
    return user._id
  },
})
