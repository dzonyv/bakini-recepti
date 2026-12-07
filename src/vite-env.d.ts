/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Convex deployment URL (written to .env.local by `npx convex dev`). */
  readonly VITE_CONVEX_URL?: string

  /** Address of the deployment's HTTP actions; derived from VITE_CONVEX_URL when unset. */
  readonly VITE_CONVEX_SITE_URL?: string

  readonly VITE_CLERK_PUBLISHABLE_KEY?: string

  /** Build identifier (commit or build time) set by vite.config.ts; matches `version.json`. */
  readonly VITE_APP_VERSION?: string

  /** Release from package.json (for example 1.0.0), set by vite.config.ts and shown in the footer. */
  readonly VITE_APP_RELEASE?: string
}
