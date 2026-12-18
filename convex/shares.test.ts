import { convexTest } from "convex-test"
import { ConvexError } from "convex/values"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { api, internal } from "./_generated/api"
import type { Doc } from "./_generated/dataModel"
import schema from "./schema"
import { MAX_SHARES_PER_RECIPE, SHARE_DAYS } from "./shares"
import { modules } from "./test.setup"

const author = { tokenIdentifier: "clerk|author" }
const sharer = { tokenIdentifier: "clerk|sharer" }
const other = { tokenIdentifier: "clerk|other" }
const admin = { tokenIdentifier: "clerk|admin" }
const pending = { tokenIdentifier: "clerk|pending" }
const disabled = { tokenIdentifier: "clerk|disabled" }
const stranger = { tokenIdentifier: "clerk|stranger" }

const TOKEN = "abcdefghijklmnopqrst_1"
const TOKEN_2 = "abcdefghijklmnopqrst-2"
const DAY_MS = 24 * 60 * 60 * 1000

async function setup() {
  const t = convexTest(schema, modules)
  await t.mutation(internal.seed.run, {})
  const { recipeId, otherRecipeId, users } = await t.run(async (ctx) => {
    const add = (name: string, status: Doc<"users">["status"] = "ACTIVE", role: Doc<"users">["role"] = "USER") =>
      ctx.db.insert("users", {
        tokenIdentifier: `clerk|${name}`,
        email: `${name}@example.test`,
        displayName: `Ime ${name}`,
        role,
        status,
      })
    const users = {
      author: await add("author"),
      sharer: await add("sharer"),
      other: await add("other"),
      admin: await add("admin", "ACTIVE", "ADMIN"),
    }
    await add("pending", "PENDING")
    await add("disabled", "DISABLED")
    const [recipe, second] = await ctx.db.query("recipes").take(2)
    await ctx.db.patch(recipe._id, { ownerId: users.author, origin: "Baka Mila" })
    await ctx.db.insert("recipeNotes", { userId: users.author, recipeId: recipe._id, text: "Tajna beleška" })
    return { recipeId: recipe._id, otherRecipeId: second._id, users }
  })
  const shares = () => t.run((ctx) => ctx.db.query("recipeShares").collect())
  const share = (token = TOKEN, as = sharer) =>
    t.withIdentity(as).mutation(api.shares.create, { recipeId, token, mode: "create" })
  return { t, recipeId, otherRecipeId, users, shares, share }
}

async function code(promise: Promise<unknown>) {
  try {
    await promise
  } catch (error) {
    return error instanceof ConvexError ? (error.data as { code: string }).code : String(error)
  }
  return "no error"
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date("2026-12-18T12:00:00Z"))
})

afterEach(() => {
  vi.useRealTimers()
})

describe("opening a shared recipe", () => {
  it("shows the recipe to someone without an account, and nothing about the members", async () => {
    const { t, recipeId, share } = await setup()
    await share()

    const recipe = await t.query(api.shares.open, { token: TOKEN })

    // The exact fields: anything added to the public answer must be a decision.
    expect(Object.keys(recipe!).sort()).toEqual([
      "category",
      "description",
      "difficulty",
      "imageUrl",
      "ingredients",
      "origin",
      "prepTimeMinutes",
      "servings",
      "steps",
      "title",
    ])
    expect(recipe!.origin).toBe("Baka Mila")
    expect(recipe!.ingredients.length).toBeGreaterThan(0)
    expect(Object.keys(recipe!.ingredients[0]).sort()).toEqual(["name", "note", "position", "quantity", "unit"])
    expect(recipe!.steps[0].position).toBe(1)
    const text = JSON.stringify(recipe)
    for (const secret of ["Ime author", "Ime sharer", "Tajna beleška", "@example.test", recipeId])
      expect(text).not.toContain(secret)
  })

  it("works the same for members and accounts waiting for approval", async () => {
    const { t, share } = await setup()
    await share()

    for (const identity of [other, pending, stranger])
      expect(await t.withIdentity(identity).query(api.shares.open, { token: TOKEN })).not.toBeNull()
  })

  it("follows later changes of the recipe", async () => {
    const { t, recipeId, share } = await setup()
    await share()
    await t.run((ctx) => ctx.db.patch(recipeId, { title: "Nova sarma" }))

    expect((await t.query(api.shares.open, { token: TOKEN }))!.title).toBe("Nova sarma")
  })

  it("reads an unknown or malformed link as missing", async () => {
    const { t, recipeId, share } = await setup()
    await share()

    for (const token of [TOKEN_2, "", "a", `${TOKEN}x`, "a".repeat(100_000), recipeId as string])
      expect(await t.query(api.shares.open, { token })).toBeNull()
  })

  it("stops after 30 days, and sharing again renews the same link", async () => {
    const { t, recipeId, shares, share } = await setup()
    await share()
    const start = Date.now()

    vi.setSystemTime(start + (SHARE_DAYS - 1) * DAY_MS)
    expect(await t.query(api.shares.open, { token: TOKEN })).not.toBeNull()
    await t.withIdentity(other).mutation(api.shares.create, { recipeId, token: TOKEN, mode: "renew" })
    vi.setSystemTime(start + (SHARE_DAYS + 1) * DAY_MS)
    expect(await t.query(api.shares.open, { token: TOKEN })).not.toBeNull()
    expect(await shares()).toHaveLength(1)

    vi.setSystemTime(start + (2 * SHARE_DAYS - 1) * DAY_MS)
    expect(await t.query(api.shares.open, { token: TOKEN })).toBeNull()
    expect(await t.withIdentity(author).query(api.shares.active, { recipeId })).toBeNull()
  })

  it("stops when the recipe is deleted, and its links go with it", async () => {
    const { t, recipeId, shares, share } = await setup()
    await share()

    await t.withIdentity(author).mutation(api.recipes.remove, { id: recipeId })

    expect(await t.query(api.shares.open, { token: TOKEN })).toBeNull()
    expect(await shares()).toEqual([])
  })

  it("stops when the member who shared it loses access", async () => {
    const { t, recipeId, users, share } = await setup()
    await share()
    await t.run((ctx) => ctx.db.patch(users.sharer, { status: "DISABLED" }))

    expect(await t.query(api.shares.open, { token: TOKEN })).toBeNull()
    // Others are not offered the dead link; the next share makes a new one and drops it.
    expect(await t.withIdentity(other).query(api.shares.active, { recipeId })).toBeNull()
    await share(TOKEN_2, other)
    expect(await t.query(api.shares.open, { token: TOKEN_2 })).not.toBeNull()
  })
})

describe("sharing a recipe", () => {
  it("lets any active member share any recipe and reuse the working link", async () => {
    const { t, recipeId, share } = await setup()
    expect(await t.withIdentity(other).query(api.shares.active, { recipeId })).toBeNull()

    await share()

    const active = { token: TOKEN, expiresAt: Date.now() + SHARE_DAYS * DAY_MS }
    const seenBy = (identity: typeof other) => t.withIdentity(identity).query(api.shares.active, { recipeId })
    expect(await seenBy(sharer)).toEqual({ ...active, canStop: true })
    expect(await seenBy(author)).toEqual({ ...active, canStop: true })
    expect(await seenBy(admin)).toEqual({ ...active, canStop: true })
    expect(await seenBy(other)).toEqual({ ...active, canStop: false })
  })

  it("keeps both links when two members share at the same moment", async () => {
    const { t, share } = await setup()
    await share(TOKEN, sharer)
    await share(TOKEN_2, other)

    expect(await t.query(api.shares.open, { token: TOKEN })).not.toBeNull()
    expect(await t.query(api.shares.open, { token: TOKEN_2 })).not.toBeNull()
  })

  it("shows each of two sharers their own link, so both can stop it", async () => {
    const { t, recipeId, share } = await setup()
    await share(TOKEN, sharer)
    await share(TOKEN_2, other)
    const seenBy = (identity: typeof other) => t.withIdentity(identity).query(api.shares.active, { recipeId })

    expect(await seenBy(sharer)).toMatchObject({ token: TOKEN, canStop: true })
    expect(await seenBy(other)).toMatchObject({ token: TOKEN_2, canStop: true })

    const stop = (identity: typeof other) => t.withIdentity(identity).mutation(api.shares.stop, { recipeId })
    expect(await stop(other)).toEqual({ stillShared: true })
    expect(await t.query(api.shares.open, { token: TOKEN_2 })).toBeNull()
    expect(await seenBy(other)).toMatchObject({ token: TOKEN, canStop: false })
    expect(await stop(sharer)).toEqual({ stillShared: false })
  })

  it("offers the newer link once one about to expire was replaced", async () => {
    const { t, recipeId, shares, share } = await setup()
    await share(TOKEN, sharer)
    const start = Date.now()
    const seenBy = (identity: typeof other) => t.withIdentity(identity).query(api.shares.active, { recipeId })

    // Four minutes before the end the app makes a new link while the old one still works.
    vi.setSystemTime(start + SHARE_DAYS * DAY_MS - 4 * 60 * 1000)
    await share(TOKEN_2, sharer)
    const expiresAt = Date.now() + SHARE_DAYS * DAY_MS

    // The next share gets the new link to extend, so no third one is made.
    expect(await seenBy(sharer)).toEqual({ token: TOKEN_2, expiresAt, canStop: true })
    expect(await seenBy(other)).toEqual({ token: TOKEN_2, expiresAt, canStop: false })
    await t.withIdentity(sharer).mutation(api.shares.create, { recipeId, token: TOKEN_2, mode: "renew" })
    expect(await shares()).toHaveLength(2)

    // One's own link still comes before another member's that lasts longer.
    vi.setSystemTime(Date.now() + DAY_MS)
    await share("abcdefghijklmnopqrst_3", other)
    expect(await seenBy(sharer)).toMatchObject({ token: TOKEN_2, canStop: true })
  })

  it("refuses guessable tokens, another recipe's token, missing recipes and too many links", async () => {
    const { t, recipeId, otherRecipeId, shares, share } = await setup()

    for (const token of ["", "sarma", "a".repeat(23), "abcdefghijklmnopqrst 1", `${TOKEN}\n`])
      expect(await code(share(token))).toBe("VALIDATION_FAILED")
    expect(await shares()).toEqual([])

    await share()
    const as = t.withIdentity(sharer)
    for (const mode of ["create", "renew"] as const)
      expect(await code(as.mutation(api.shares.create, { recipeId: otherRecipeId, token: TOKEN, mode }))).toBe(
        "CONFLICT",
      )

    for (let index = 1; index < MAX_SHARES_PER_RECIPE; index++) await share(`abcdefghijklmnopqrstu${index}`)
    expect(await code(share(TOKEN_2))).toBe("CONFLICT")
    expect(await shares()).toHaveLength(MAX_SHARES_PER_RECIPE)
    // Expired links make room again.
    vi.setSystemTime(Date.now() + (SHARE_DAYS + 1) * DAY_MS)
    await share(TOKEN_2)
    expect((await shares()).map((row) => row.token)).toEqual([TOKEN_2])

    await t.withIdentity(author).mutation(api.recipes.remove, { id: recipeId })
    expect(await code(share())).toBe("NOT_FOUND")
    expect(await as.query(api.shares.active, { recipeId })).toBeNull()
    expect(await as.query(api.shares.active, { recipeId: "nije-id" })).toBeNull()
  })

  it("is refused to anonymous, unknown, pending and disabled accounts", async () => {
    const { t, recipeId, shares, share } = await setup()
    await share()

    const callers = [
      [t, "UNAUTHENTICATED"],
      [t.withIdentity(stranger), "NOT_REGISTERED"],
      [t.withIdentity(pending), "ACCOUNT_PENDING"],
      [t.withIdentity(disabled), "ACCOUNT_DISABLED"],
    ] as const
    for (const [caller, expected] of callers) {
      expect(await code(caller.query(api.shares.active, { recipeId }))).toBe(expected)
      for (const mode of ["create", "renew"] as const)
        expect(await code(caller.mutation(api.shares.create, { recipeId, token: TOKEN_2, mode }))).toBe(expected)
      expect(await code(caller.mutation(api.shares.stop, { recipeId }))).toBe(expected)
    }
    expect((await shares()).map((row) => row.token)).toEqual([TOKEN])
  })
})

describe("stopping a share", () => {
  it.each(["revoked", "expired", "disabled"])("rejects delayed renewal of a %s link", async (reason) => {
    const { t, recipeId, share, users, shares } = await setup()
    await share()
    const renewal = { recipeId, token: TOKEN, mode: "renew" } as const
    if (reason === "revoked") await t.withIdentity(admin).mutation(api.shares.stop, { recipeId })
    if (reason === "expired") vi.setSystemTime(Date.now() + SHARE_DAYS * DAY_MS)
    if (reason === "disabled") await t.run((ctx) => ctx.db.patch(users.sharer, { status: "DISABLED" }))
    const before = await shares()

    expect(await code(t.withIdentity(other).mutation(api.shares.create, renewal))).toBe("CONFLICT")
    expect(await shares()).toEqual(before)
    expect(await t.query(api.shares.open, { token: TOKEN })).toBeNull()
  })

  it("is for the member who shared it, the author and administrators", async () => {
    for (const identity of [sharer, author, admin]) {
      const { t, recipeId, share } = await setup()
      await share()

      await t.withIdentity(identity).mutation(api.shares.stop, { recipeId })

      expect(await t.query(api.shares.open, { token: TOKEN })).toBeNull()
      expect(await t.withIdentity(identity).query(api.shares.active, { recipeId })).toBeNull()
    }
  })

  it("is refused to other members, also after they renewed the link", async () => {
    const { t, recipeId, share } = await setup()
    await share()
    await t.withIdentity(other).mutation(api.shares.create, { recipeId, token: TOKEN, mode: "renew" })

    expect(await code(t.withIdentity(other).mutation(api.shares.stop, { recipeId }))).toBe("FORBIDDEN")
    expect(await t.query(api.shares.open, { token: TOKEN })).not.toBeNull()
  })

  it("stops only the caller's own link when another member shared too, and all for the author", async () => {
    const { t, recipeId, shares, share } = await setup()
    await share(TOKEN, sharer)
    await share(TOKEN_2, other)

    await t.withIdentity(sharer).mutation(api.shares.stop, { recipeId })
    expect((await shares()).map((row) => row.token)).toEqual([TOKEN_2])

    await share(TOKEN, sharer)
    await t.withIdentity(author).mutation(api.shares.stop, { recipeId })
    expect(await shares()).toEqual([])
    // Nothing left to stop: a second tap is not an error.
    expect(await code(t.withIdentity(other).mutation(api.shares.stop, { recipeId }))).toBe("no error")
  })
})

describe("nightly cleanup", () => {
  it("deletes expired links only", async () => {
    const { t, shares, share } = await setup()
    await share()
    vi.setSystemTime(Date.now() + 10 * DAY_MS)
    await share(TOKEN_2, other)
    vi.setSystemTime(Date.now() + 25 * DAY_MS)

    expect(await t.mutation(internal.shares.forgetExpired, {})).toBe(1)
    expect((await shares()).map((row) => row.token)).toEqual([TOKEN_2])
  })
})
