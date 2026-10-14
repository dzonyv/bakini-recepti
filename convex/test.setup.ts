/// <reference types="vite/client" />
// Every Convex module except tests and type declarations, for convex-test's in-memory backend.
export const modules = import.meta.glob(["./**/*.{ts,js}", "!./**/*.test.ts", "!./**/*.d.ts", "!./test.setup.ts"])
