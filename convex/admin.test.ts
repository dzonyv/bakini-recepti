import { convexTest } from "convex-test"
import { ConvexError } from "convex/values"
import { describe, expect, it } from "vitest"

import { api, internal } from "./_generated/api"
import type { Id } from "./_generated/dataModel"
import schema from "./schema"
import { modules } from "./test.setup"

const admin = { tokenIdentifier: "clerk|admin" }
const member = { tokenIdentifier: "clerk|member" }

type Status = "ACTIVE" | "PENDING" | "DISABLED"

async function setup() {
  const t = convexTest(schema, modules)
  await t.mutation(internal.seed.run, {})
  const insert = (token: string, name: string, role: "USER" | "ADMIN", status: Status) =>
    t.run((ctx) =>
      ctx.db.insert("users", {
        tokenIdentifier: token,
        email: `${name}@example.test`,
        displayName: name,
        role,
        status,
      }),
    )
  const ids = {
    admin: await insert(admin.tokenIdentifier, "Ana", "ADMIN", "ACTIVE"),
    member: await insert(member.tokenIdentifier, "Mira", "USER", "ACTIVE"),
    pending: await insert("clerk|pending", "Zoran", "USER", "PENDING"),
    banned: await insert("clerk|banned", "Boban", "USER", "DISABLED"),
  }
  return { t, ids, insert }
}

async function code(promise: Promise<unknown>) {
  try {
    await promise
  } catch (error) {
    return error instanceof ConvexError ? (error.data as { code: string }).code : String(error)
  }
  return "no error"
}

describe("admin users", () => {
  it("lists family accounts with pending ones first and hides system accounts", async () => {
    const { t } = await setup()

    const result = await t.withIdentity(admin).query(api.adminUsers.list, {})

    expect(result.users.map((user) => user.displayName)).toEqual(["Zoran", "Ana", "Mira", "Boban"])
    expect(result).toMatchObject({ pending: 1, activeAdmins: 1, maxActiveAdmins: 2 })
    expect(result.users.find((user) => user.displayName === "Ana")?.isSelf).toBe(true)
    expect((await t.withIdentity(admin).query(api.adminUsers.list, { status: "PENDING" })).users).toHaveLength(1)
  })

  it("lists the viewing administrator first, then the newest members, disabled ones last", async () => {
    const { t, insert } = await setup()
    await insert("clerk|vesna", "Vesna", "USER", "ACTIVE")
    await insert("clerk|dara", "Dara", "USER", "DISABLED")

    const names = async (identity: { tokenIdentifier: string }) =>
      (await t.withIdentity(identity).query(api.adminUsers.list, {})).users.map((user) => user.displayName)

    expect(await names(admin)).toEqual(["Zoran", "Ana", "Vesna", "Mira", "Dara", "Boban"])

    // A second administrator sees their own account on top instead.
    await t.run(async (ctx) => {
      const mira = await ctx.db
        .query("users")
        .withIndex("by_token", (q) => q.eq("tokenIdentifier", member.tokenIdentifier))
        .unique()
      await ctx.db.patch(mira!._id, { role: "ADMIN" })
    })
    expect(await names(member)).toEqual(["Zoran", "Mira", "Vesna", "Ana", "Dara", "Boban"])
  })

  it("approves, bans and reactivates members", async () => {
    const { t, ids } = await setup()
    const status = async (id: Id<"users">) => (await t.run((ctx) => ctx.db.get(id)))!.status

    await t.withIdentity(admin).mutation(api.adminUsers.setStatus, { userId: ids.pending, status: "ACTIVE" })
    await t.withIdentity(admin).mutation(api.adminUsers.setStatus, { userId: ids.member, status: "DISABLED" })
    await t.withIdentity(admin).mutation(api.adminUsers.setStatus, { userId: ids.banned, status: "ACTIVE" })

    expect([await status(ids.pending), await status(ids.member), await status(ids.banned)]).toEqual([
      "ACTIVE",
      "DISABLED",
      "ACTIVE",
    ])
    // A banned member loses access immediately.
    expect(await code(t.withIdentity(member).query(api.recipes.list, {}))).toBe("ACCOUNT_DISABLED")
  })

  it("protects the admin's own account, other admins and system accounts", async () => {
    const { t, ids, insert } = await setup()
    const otherAdmin = await insert("clerk|admin2", "Vera", "ADMIN", "ACTIVE")
    const demoOwner = await t.run(
      async (ctx) =>
        (await ctx.db
          .query("users")
          .withIndex("by_token", (q) => q.eq("tokenIdentifier", "seed:demo-recipes"))
          .unique())!._id,
    )
    const setStatus = (userId: Id<"users">) =>
      t.withIdentity(admin).mutation(api.adminUsers.setStatus, { userId, status: "DISABLED" })

    expect(await code(setStatus(ids.admin))).toBe("FORBIDDEN")
    expect(await code(setStatus(otherAdmin))).toBe("FORBIDDEN")
    expect(await code(setStatus(demoOwner))).toBe("NOT_FOUND")
  })

  it("keeps at most two active administrators and promotes only active members", async () => {
    const { t, ids, insert } = await setup()

    expect(await code(t.withIdentity(admin).mutation(api.adminUsers.promote, { userId: ids.pending }))).toBe("CONFLICT")
    await t.withIdentity(admin).mutation(api.adminUsers.promote, { userId: ids.member })
    const third = await insert("clerk|third", "Toma", "USER", "ACTIVE")

    expect(await code(t.withIdentity(admin).mutation(api.adminUsers.promote, { userId: third }))).toBe("CONFLICT")
    expect((await t.withIdentity(admin).query(api.adminUsers.list, {})).activeAdmins).toBe(2)
  })

  it("is closed to regular members and anonymous visitors", async () => {
    const { t, ids } = await setup()

    expect(await code(t.withIdentity(member).query(api.adminUsers.list, {}))).toBe("FORBIDDEN")
    expect(
      await code(t.withIdentity(member).mutation(api.adminUsers.setStatus, { userId: ids.pending, status: "ACTIVE" })),
    ).toBe("FORBIDDEN")
    expect(await code(t.withIdentity(member).mutation(api.adminUsers.promote, { userId: ids.member }))).toBe(
      "FORBIDDEN",
    )
    expect(await code(t.query(api.adminUsers.list, {}))).toBe("UNAUTHENTICATED")
  })
})

describe("admin catalog", () => {
  it("creates, renames, reorders and deactivates categories with unique slugs", async () => {
    const { t } = await setup()
    const as = t.withIdentity(admin)

    const id = await as.mutation(api.catalogAdmin.createCategory, { name: "  Zimnica   i  turšija " })
    let created = (await as.query(api.catalogAdmin.categories, {})).find((item) => item.id === id)!
    expect(created).toMatchObject({
      name: "Zimnica i turšija",
      slug: "zimnica-i-tursija",
      active: true,
      displayOrder: 70,
    })

    expect(await code(as.mutation(api.catalogAdmin.createCategory, { name: "ZIMNICA I TURŠIJA" }))).toBe("CONFLICT")
    expect(await code(as.mutation(api.catalogAdmin.createCategory, { name: " !! " }))).toBe("VALIDATION_FAILED")

    await as.mutation(api.catalogAdmin.updateCategory, { id, name: "Zimnica", displayOrder: 5, active: false })
    created = (await as.query(api.catalogAdmin.categories, {}))[0]
    expect(created).toMatchObject({ name: "Zimnica", slug: "zimnica", active: false, displayOrder: 5 })
    // Inactive categories disappear from the member-facing list.
    expect((await as.query(api.categories.list, {})).map((item) => item.name)).not.toContain("Zimnica")
  })

  it("deletes only unused categories and ingredients", async () => {
    const { t } = await setup()
    const as = t.withIdentity(admin)
    const [mainDish] = await as.query(api.catalogAdmin.categories, {})
    const beans = (await as.query(api.ingredients.list, {})).find((item) => item.name === "Pasulj")!

    expect(await code(as.mutation(api.catalogAdmin.deleteCategory, { id: mainDish.id }))).toBe("CONFLICT")
    expect(await code(as.mutation(api.catalogAdmin.deleteIngredient, { id: beans.id }))).toBe("CONFLICT")

    const spare = await as.mutation(api.catalogAdmin.createCategory, { name: "Prazna" })
    await as.mutation(api.catalogAdmin.deleteCategory, { id: spare })
    const rice = await as.mutation(api.catalogAdmin.createIngredient, { name: "Integralni pirinač" })
    await as.mutation(api.catalogAdmin.deleteIngredient, { id: rice })
    expect((await as.query(api.ingredients.list, {})).map((item) => item.name)).not.toContain("Integralni pirinač")
  })

  it("keeps ingredient names unique ignoring case and diacritics", async () => {
    const { t } = await setup()
    const as = t.withIdentity(admin)

    expect(await code(as.mutation(api.catalogAdmin.createIngredient, { name: "secer" }))).toBe("CONFLICT")
    const dill = await as.mutation(api.catalogAdmin.createIngredient, { name: "Mirodjija" })
    await as.mutation(api.catalogAdmin.renameIngredient, { id: dill, name: "Mirođija" })
    expect((await as.query(api.ingredients.list, {})).map((item) => item.name)).toContain("Mirođija")
    const beans = (await as.query(api.ingredients.list, {})).find((item) => item.name === "Pasulj")!
    expect(await code(as.mutation(api.catalogAdmin.renameIngredient, { id: dill, name: beans.name }))).toBe("CONFLICT")
  })

  it("is closed to regular members", async () => {
    const { t } = await setup()

    expect(await code(t.withIdentity(member).query(api.catalogAdmin.categories, {}))).toBe("FORBIDDEN")
    expect(await code(t.withIdentity(member).mutation(api.catalogAdmin.createIngredient, { name: "Kim" }))).toBe(
      "FORBIDDEN",
    )
  })
})
