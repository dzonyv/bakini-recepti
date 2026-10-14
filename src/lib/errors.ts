import { ConvexError } from "convex/values"

/** User-facing Serbian text for an error thrown by a Convex query or mutation. */
export function convexErrorMessage(error: unknown): string {
  if (error instanceof ConvexError) {
    const data = error.data as { message?: unknown } | string
    if (typeof data === "string") return data
    if (typeof data?.message === "string") return data.message
  }
  return "Došlo je do greške. Proverite vezu i pokušajte ponovo."
}
