import { convexTest } from "convex-test"
import { afterEach, describe, expect, it, vi } from "vitest"

import { api, internal } from "./_generated/api"
import schema from "./schema"
import { modules } from "./test.setup"

const owner = { tokenIdentifier: "clerk|owner", email: "Vlasnik@Example.test", emailVerified: true, name: "Vlasnik" }

describe("users", () => {
  afterEach(() => vi.unstubAllEnvs())

  it("makes the verified ADMIN_EMAIL account an active administrator", async () => {
    vi.stubEnv("ADMIN_EMAIL", "vlasnik@example.test")
    const t = convexTest(schema, modules)

    await t.withIdentity(owner).mutation(api.users.ensure, {})

    expect(await t.withIdentity(owner).query(api.users.me, {})).toMatchObject({ role: "ADMIN", status: "ACTIVE" })
  })

  it("promotes an account created before its token carried the e-mail", async () => {
    vi.stubEnv("ADMIN_EMAIL", "vlasnik@example.test")
    const t = convexTest(schema, modules)
    const withoutClaims = { tokenIdentifier: owner.tokenIdentifier }

    await t.withIdentity(withoutClaims).mutation(api.users.ensure, {})
    expect(await t.withIdentity(withoutClaims).query(api.users.me, {})).toMatchObject({
      status: "PENDING",
      displayName: "Član porodice",
    })

    await t.withIdentity(owner).mutation(api.users.ensure, {})

    expect(await t.withIdentity(owner).query(api.users.me, {})).toMatchObject({
      role: "ADMIN",
      status: "ACTIVE",
      displayName: "Vlasnik",
    })
  })

  it("never promotes an unverified address and leaves new accounts pending", async () => {
    vi.stubEnv("ADMIN_EMAIL", "vlasnik@example.test")
    const t = convexTest(schema, modules)
    const squatter = { ...owner, tokenIdentifier: "clerk|squatter", emailVerified: false }

    await t.withIdentity(squatter).mutation(api.users.ensure, {})

    expect(await t.withIdentity(squatter).query(api.users.me, {})).toMatchObject({ role: "USER", status: "PENDING" })
  })

  it("is idempotent and approval activates a pending account", async () => {
    const t = convexTest(schema, modules)
    const member = { tokenIdentifier: "clerk|member", email: "clan@example.test", name: "Član" }

    const first = await t.withIdentity(member).mutation(api.users.ensure, {})
    expect(await t.withIdentity(member).mutation(api.users.ensure, {})).toBe(first)

    await t.mutation(internal.users.approveByEmail, { email: "CLAN@example.test" })

    expect(await t.withIdentity(member).query(api.users.me, {})).toMatchObject({ status: "ACTIVE" })
  })

  it("returns null for anonymous visitors", async () => {
    expect(await convexTest(schema, modules).query(api.users.me, {})).toBeNull()
  })
})
