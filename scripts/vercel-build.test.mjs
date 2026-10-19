import { describe, expect, it } from "vitest"

import { deployArgs } from "./vercel-build.mjs"

const deploy = ["convex", "deploy", "--cmd", "npx -y pnpm@11.19.0 build", "--cmd-url-env-var-name", "VITE_CONVEX_URL"]

describe("Vercel build", () => {
  it("deploys production with the production key and no seeding", () => {
    expect(deployArgs({ VERCEL_ENV: "production", CONVEX_DEPLOY_KEY: "prod:team:app|secret" })).toEqual({
      args: deploy,
    })
  })

  it("gives a preview its own seeded deployment", () => {
    expect(deployArgs({ VERCEL_ENV: "preview", CONVEX_DEPLOY_KEY: "preview:team:app|secret" })).toEqual({
      args: [...deploy, "--preview-run", "seed:run"],
    })
  })

  it("refuses the production key in a preview, so a branch never touches the family's data", () => {
    expect(deployArgs({ VERCEL_ENV: "preview", CONVEX_DEPLOY_KEY: "prod:team:app|secret" })).toEqual({
      error: expect.stringContaining("produkcijski ključ ovde nije dozvoljen"),
    })
  })

  it("refuses a preview key in production and a missing key anywhere", () => {
    expect(deployArgs({ VERCEL_ENV: "production", CONVEX_DEPLOY_KEY: "preview:team:app|secret" })).toEqual({
      error: expect.stringContaining("a ne preview ključ"),
    })
    expect(deployArgs({ VERCEL_ENV: "preview" })).toEqual({ error: expect.stringContaining("nije podešen") })
  })
})
