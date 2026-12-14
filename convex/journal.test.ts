import { convexTest } from "convex-test"
import { ConvexError } from "convex/values"
import { describe, expect, it, vi } from "vitest"

import { api, internal } from "./_generated/api"
import schema from "./schema"
import { modules } from "./test.setup"

const mira = { tokenIdentifier: "clerk|mira" }
const pera = { tokenIdentifier: "clerk|pera" }

async function setup(status: "ACTIVE" | "PENDING" = "ACTIVE") {
  const t = convexTest(schema, modules)
  await t.mutation(internal.seed.run, {})
  const ids = await t.run(async (ctx) => {
    const miraId = await ctx.db.insert("users", {
      tokenIdentifier: mira.tokenIdentifier,
      email: "mira@example.test",
      displayName: "Mira",
      role: "USER",
      status,
    })
    await ctx.db.insert("users", {
      tokenIdentifier: pera.tokenIdentifier,
      email: "pera@example.test",
      displayName: "Pera",
      role: "USER",
      status: "ACTIVE",
    })
    const recipe = (await ctx.db.query("recipes").first())!
    return { miraId, recipeId: recipe._id }
  })
  return { t, ...ids }
}

/** Today's UTC day, always accepted as the member's local day. */
const today = () => new Date().toISOString().slice(0, 10)

async function code(promise: Promise<unknown>) {
  try {
    await promise
  } catch (error) {
    return error instanceof ConvexError ? (error.data as { code: string }).code : String(error)
  }
  return "no error"
}

describe("recipe journal", () => {
  it("records cooking, newest first, and lets a mistake be removed", async () => {
    vi.useFakeTimers()
    try {
      const { t, recipeId } = await setup()
      const as = t.withIdentity(mira)
      vi.setSystemTime(new Date("2026-10-01T18:00:00Z"))
      const first = await as.mutation(api.journal.markCooked, { recipeId, day: "2026-10-01" })
      vi.setSystemTime(new Date("2026-10-12T18:00:00Z"))
      await as.mutation(api.journal.markCooked, { recipeId, day: "2026-10-12" })

      expect((await as.query(api.journal.forRecipe, { recipeId })).cooked.map((entry) => entry.at)).toEqual([
        Date.parse("2026-10-12T18:00:00Z"),
        Date.parse("2026-10-01T18:00:00Z"),
      ])

      await as.mutation(api.journal.removeCooked, { id: first })
      expect((await as.query(api.journal.forRecipe, { recipeId })).cooked).toHaveLength(1)
    } finally {
      vi.useRealTimers()
    }
  })

  it("records a day once, whatever the number of taps", async () => {
    vi.useFakeTimers()
    try {
      const { t, recipeId } = await setup()
      const as = t.withIdentity(mira)
      vi.setSystemTime(new Date("2026-10-17T10:00:00Z"))

      const first = await as.mutation(api.journal.markCooked, { recipeId, day: "2026-10-17" })
      expect(await as.mutation(api.journal.markCooked, { recipeId, day: "2026-10-17" })).toBe(first)
      // An older app sends no day: the family's day (Belgrade) is the same one.
      expect(await as.mutation(api.journal.markCooked, { recipeId })).toBe(first)
      expect((await as.query(api.journal.forRecipe, { recipeId })).cooked).toEqual([
        { id: first, at: Date.parse("2026-10-17T10:00:00Z"), day: "2026-10-17" },
      ])

      // Another member keeps their own day.
      await t.withIdentity(pera).mutation(api.journal.markCooked, { recipeId, day: "2026-10-17" })
      expect(await t.run(async (ctx) => (await ctx.db.query("cooked").collect()).length)).toBe(2)

      // Across midnight in another time zone the next local day is still today somewhere.
      await as.mutation(api.journal.markCooked, { recipeId, day: "2026-10-18" })
      expect((await as.query(api.journal.forRecipe, { recipeId })).cooked).toHaveLength(2)
    } finally {
      vi.useRealTimers()
    }
  })

  it("returns the newest 100 dates and says when there are more", async () => {
    const { t, miraId, recipeId } = await setup()
    const add = (count: number, from: number) =>
      t.run(async (ctx) => {
        for (let index = 0; index < count; index++) {
          const at = Date.parse("2020-01-01T12:00:00Z") + (from + index) * 86_400_000
          await ctx.db.insert("cooked", {
            userId: miraId,
            recipeId,
            at,
            day: new Date(at).toISOString().slice(0, 10),
          })
        }
      })
    const as = t.withIdentity(mira)

    await add(100, 0)
    const exactly = await as.query(api.journal.forRecipe, { recipeId })
    expect(exactly.cooked).toHaveLength(100)
    expect(exactly.hasMore).toBe(false)

    await add(1, 100)
    const more = await as.query(api.journal.forRecipe, { recipeId })
    expect(more.cooked).toHaveLength(100)
    expect(more.hasMore).toBe(true)
    // Newest first: the oldest date is the one left out.
    expect(more.cooked[0].day).toBe(
      new Date(Date.parse("2020-01-01T12:00:00Z") + 100 * 86_400_000).toISOString().slice(0, 10),
    )
    expect(more.cooked.some((entry) => entry.day === "2020-01-01")).toBe(false)
  })

  it("accepts only today's day in a valid form", async () => {
    vi.useFakeTimers()
    try {
      const { t, recipeId } = await setup()
      const as = t.withIdentity(mira)
      vi.setSystemTime(new Date("2026-10-17T10:00:00Z"))

      for (const day of ["2026-10-15", "2026-10-19", "17.10.2026.", "2026-02-30", ""])
        expect(await code(as.mutation(api.journal.markCooked, { recipeId, day }))).toBe("VALIDATION_FAILED")
      expect(await t.run(async (ctx) => (await ctx.db.query("cooked").collect()).length)).toBe(0)
    } finally {
      vi.useRealTimers()
    }
  })

  it("saves, replaces and deletes the member's note", async () => {
    const { t, recipeId } = await setup()
    const as = t.withIdentity(mira)

    await as.mutation(api.journal.saveNote, { recipeId, text: "  Manje soli.  " })
    expect((await as.query(api.journal.forRecipe, { recipeId })).note).toBe("Manje soli.")
    await as.mutation(api.journal.saveNote, { recipeId, text: "Duže peći." })
    expect((await as.query(api.journal.forRecipe, { recipeId })).note).toBe("Duže peći.")
    await as.mutation(api.journal.saveNote, { recipeId, text: " " })
    expect((await as.query(api.journal.forRecipe, { recipeId })).note).toBe("")
    expect(await t.run(async (ctx) => (await ctx.db.query("recipeNotes").collect()).length)).toBe(0)
  })

  it("rejects a note that is too long", async () => {
    const { t, recipeId } = await setup()

    expect(await code(t.withIdentity(mira).mutation(api.journal.saveNote, { recipeId, text: "x".repeat(2001) }))).toBe(
      "VALIDATION_FAILED",
    )
  })

  it("is private to its author", async () => {
    const { t, recipeId } = await setup()
    const entry = await t.withIdentity(mira).mutation(api.journal.markCooked, { recipeId, day: today() })
    await t.withIdentity(mira).mutation(api.journal.saveNote, { recipeId, text: "Samo za mene." })

    expect(await t.withIdentity(pera).query(api.journal.forRecipe, { recipeId })).toEqual({
      cooked: [],
      hasMore: false,
      note: "",
    })
    expect(await code(t.withIdentity(pera).mutation(api.journal.removeCooked, { id: entry }))).toBe("NOT_FOUND")
  })

  it("disappears with the recipe", async () => {
    const { t, miraId, recipeId } = await setup()
    await t.run(async (ctx) => ctx.db.patch(recipeId, { ownerId: miraId }))
    await t.withIdentity(mira).mutation(api.journal.markCooked, { recipeId, day: today() })
    await t.withIdentity(pera).mutation(api.journal.saveNote, { recipeId, text: "Perina beleška." })

    await t.withIdentity(mira).mutation(api.recipes.remove, { id: recipeId })

    expect(
      await t.run(
        async (ctx) =>
          (await ctx.db.query("cooked").collect()).length + (await ctx.db.query("recipeNotes").collect()).length,
      ),
    ).toBe(0)
  })

  it("is closed to anonymous, unknown and pending accounts", async () => {
    const { t, recipeId } = await setup("PENDING")

    expect(await code(t.query(api.journal.forRecipe, { recipeId }))).toBe("UNAUTHENTICATED")
    expect(
      await code(
        t.withIdentity({ tokenIdentifier: "clerk|x" }).mutation(api.journal.markCooked, { recipeId, day: today() }),
      ),
    ).toBe("NOT_REGISTERED")
    expect(await code(t.withIdentity(mira).mutation(api.journal.saveNote, { recipeId, text: "x" }))).toBe(
      "ACCOUNT_PENDING",
    )
  })
})
