// @ts-check
/**
 * Vercel build (vercel.json "buildCommand"): publishes the Convex functions, then builds the
 * frontend against that deployment.
 *
 * - Production (main): CONVEX_DEPLOY_KEY is the production key; the family's data.
 * - Preview (any other branch): CONVEX_DEPLOY_KEY is a preview key, so every branch gets its own
 *   empty Convex deployment, seeded with the demo recipes. A production key is refused here, so a
 *   misconfigured preview can never change the family's data.
 *
 * Setup: docs/14-convex-migration.md, "Preview okruženja".
 */
import { spawnSync } from "node:child_process"
import { fileURLToPath } from "node:url"

const BUILD = "npx -y pnpm@11.19.0 build"

/**
 * The `npx convex deploy` arguments for this Vercel environment, or an error message.
 *
 * @param {Record<string, string | undefined>} env
 * @returns {{ args: string[] } | { error: string }}
 */
export function deployArgs(env) {
  const key = env.CONVEX_DEPLOY_KEY ?? ""
  const args = ["convex", "deploy", "--cmd", BUILD, "--cmd-url-env-var-name", "VITE_CONVEX_URL"]
  if (!key) return { error: `CONVEX_DEPLOY_KEY nije podešen za Vercel okruženje „${env.VERCEL_ENV ?? "?"}”.` }

  if (env.VERCEL_ENV === "production") {
    if (key.startsWith("preview:"))
      return { error: "Produkcijski build traži produkcijski Convex ključ, a ne preview ključ." }
    return { args }
  }

  if (!key.startsWith("preview:"))
    return { error: "Preview build traži Convex preview ključ (preview:…); produkcijski ključ ovde nije dozvoljen." }
  // Runs only when the deployment is created, so later pushes to the branch keep their data.
  return { args: [...args, "--preview-run", "seed:run"] }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const plan = deployArgs(process.env)
  if ("error" in plan) {
    console.error(plan.error)
    process.exit(1)
  }
  console.log(`Vercel ${process.env.VERCEL_ENV}: npx ${plan.args.join(" ")}`)
  const result = spawnSync("npx", plan.args, { stdio: "inherit", shell: process.platform === "win32" })
  process.exit(result.status ?? 1)
}
