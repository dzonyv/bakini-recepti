import { v } from "convex/values"

import type { Doc, Id } from "./_generated/dataModel"
import { mutation, query, type MutationCtx } from "./_generated/server"
import { fail, requireAdmin } from "./lib/access"

const MAX_ACTIVE_ADMINS = 2

// A family app stays far below this; the bound keeps the query cheap if it ever grows.
const MAX_USERS = 1000

const statusFilter = v.union(v.literal("ALL"), v.literal("PENDING"), v.literal("ACTIVE"), v.literal("DISABLED"))

const statusOrder = { PENDING: 0, ACTIVE: 1, DISABLED: 2 } as const

function isSystemAccount(user: Doc<"users">) {
  return user.tokenIdentifier.startsWith("seed:")
}

/**
 * Family accounts: those waiting for approval first, then the viewing administrator, then the
 * newest registrations; disabled accounts last.
 */
export const list = query({
  args: { status: v.optional(statusFilter) },
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx)
    const users = (await ctx.db.query("users").take(MAX_USERS)).filter((user) => !isSystemAccount(user))
    const status = args.status ?? "ALL"
    return {
      activeAdmins: users.filter((user) => user.role === "ADMIN" && user.status === "ACTIVE").length,
      maxActiveAdmins: MAX_ACTIVE_ADMINS,
      pending: users.filter((user) => user.status === "PENDING").length,
      users: users
        .filter((user) => status === "ALL" || user.status === status)
        .sort(
          (left, right) =>
            statusOrder[left.status] - statusOrder[right.status] ||
            Number(right._id === admin._id) - Number(left._id === admin._id) ||
            right._creationTime - left._creationTime,
        )
        .map((user) => ({
          id: user._id,
          email: user.email,
          displayName: user.displayName,
          role: user.role,
          status: user.status,
          isSelf: user._id === admin._id,
        })),
    }
  },
})

/** The account an administrator may change: never their own, another admin or a system account. */
async function changeableUser(ctx: MutationCtx, admin: Doc<"users">, userId: Id<"users">) {
  const user = await ctx.db.get(userId)
  if (!user || isSystemAccount(user)) fail("NOT_FOUND", "Nalog ne postoji.")
  if (user._id === admin._id) fail("FORBIDDEN", "Svoj nalog ne možete menjati.")
  if (user.role === "ADMIN") fail("FORBIDDEN", "Nalog administratora je zaštićen.")
  return user
}

/**
 * Approves a pending account or reactivates a banned one (ACTIVE), or rejects or bans one
 * (DISABLED). Banned members keep their recipes but cannot read or change anything.
 */
export const setStatus = mutation({
  args: { userId: v.id("users"), status: v.union(v.literal("ACTIVE"), v.literal("DISABLED")) },
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx)
    const user = await changeableUser(ctx, admin, args.userId)
    if (user.status !== args.status) await ctx.db.patch(user._id, { status: args.status })
    return args.status
  },
})

/** Makes an active member an administrator, keeping at most two active administrators. */
export const promote = mutation({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx)
    const user = await changeableUser(ctx, admin, args.userId)
    if (user.status !== "ACTIVE") fail("CONFLICT", "Samo aktivan nalog može postati administrator.")
    // Mutations are serializable, so two admins promoting at once cannot exceed the limit.
    const activeAdmins = await ctx.db
      .query("users")
      .withIndex("by_role_status", (q) => q.eq("role", "ADMIN").eq("status", "ACTIVE"))
      .collect()
    if (activeAdmins.length >= MAX_ACTIVE_ADMINS)
      fail("CONFLICT", `Već postoje ${MAX_ACTIVE_ADMINS} aktivna administratora.`)
    await ctx.db.patch(user._id, { role: "ADMIN" })
    return "ADMIN"
  },
})
