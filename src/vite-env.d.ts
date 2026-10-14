/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Convex deployment URL; together with the Clerk key it switches the app to Convex. */
  readonly VITE_CONVEX_URL?: string

  readonly VITE_CLERK_PUBLISHABLE_KEY?: string
}
