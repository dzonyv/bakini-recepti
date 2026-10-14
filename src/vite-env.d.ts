/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Convex deployment URL (written to .env.local by `npx convex dev`). */
  readonly VITE_CONVEX_URL?: string

  readonly VITE_CLERK_PUBLISHABLE_KEY?: string
}
