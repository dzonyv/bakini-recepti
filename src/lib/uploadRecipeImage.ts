import { useAuth } from "@clerk/react"
import { ConvexError } from "convex/values"
import { useCallback } from "react"

import type { Id } from "../../convex/_generated/dataModel"

/**
 * The address of the deployment's HTTP actions: `.convex.site` beside `.convex.cloud`, or the
 * next port for a local backend (3210 → 3211). `VITE_CONVEX_SITE_URL` overrides it.
 */
export function convexSiteUrl(convexUrl: string, explicit?: string) {
  if (explicit) return explicit.replace(/\/+$/, "")
  const url = new URL(convexUrl)
  if (url.hostname.endsWith(".convex.cloud")) url.hostname = url.hostname.replace(/\.convex\.cloud$/, ".convex.site")
  else if (url.port) url.port = String(Number(url.port) + 1)
  return url.origin
}

/**
 * Sends a prepared photo to the upload HTTP action, which checks it and attaches it to the
 * recipe. Throws a ConvexError with the server's Serbian message when the server refuses it,
 * and an Error when the request fails.
 */
export async function uploadRecipeImage(file: File, recipeId: Id<"recipes">, token: string | null, siteUrl: string) {
  const response = await fetch(`${siteUrl}/images/upload?recipeId=${encodeURIComponent(recipeId)}`, {
    method: "POST",
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), "Content-Type": file.type },
    body: file,
  })

  if (response.ok) return

  const refusal = (await response.json().catch(() => null)) as { code?: unknown; message?: unknown } | null

  if (typeof refusal?.message === "string")
    throw new ConvexError({ code: String(refusal.code), message: refusal.message })

  throw new Error(`Upload failed: ${response.status}`)
}

/**
 * Upload for the recipe forms (the full one and the simple one): takes the same Clerk token
 * Convex uses, as ConvexProviderWithClerk asks for it.
 */
export function useUploadRecipeImage() {
  const { getToken, sessionClaims } = useAuth()

  const nativeConvexToken = sessionClaims?.aud === "convex"

  return useCallback(
    async (file: File, recipeId: Id<"recipes">) => {
      const token = nativeConvexToken ? await getToken() : await getToken({ template: "convex" })

      const siteUrl = convexSiteUrl(import.meta.env.VITE_CONVEX_URL ?? "", import.meta.env.VITE_CONVEX_SITE_URL)

      await uploadRecipeImage(file, recipeId, token, siteUrl)
    },
    [getToken, nativeConvexToken],
  )
}
