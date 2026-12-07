import { ConvexError } from "convex/values"

import type { Id } from "../../convex/_generated/dataModel"

/** Why the server refused the uploaded file; null when the photo was attached. */
type Rejection = { code: string; message: string } | null

/**
 * Sends a prepared photo to Convex storage and attaches it to the recipe. Shared by the full
 * recipe form and the simple one; throws when the upload or the attachment fails.
 */
export async function uploadRecipeImage(
  file: File,
  recipeId: Id<"recipes">,
  generateUploadUrl: () => Promise<string>,
  setRecipeImage: (args: { recipeId: Id<"recipes">; storageId: Id<"_storage"> }) => Promise<Rejection>,
) {
  const response = await fetch(await generateUploadUrl(), {
    method: "POST",
    headers: { "Content-Type": file.type },
    body: file,
  })

  if (!response.ok) throw new Error(`Upload failed: ${response.status}`)

  const { storageId } = (await response.json()) as { storageId: Id<"_storage"> }

  // The server returns a rejection instead of throwing it, so that it can delete the file.
  const rejection = await setRecipeImage({ recipeId, storageId })

  if (rejection) throw new ConvexError(rejection)
}
