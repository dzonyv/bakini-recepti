import type { Id } from "../../convex/_generated/dataModel"

/**
 * Sends a prepared photo to Convex storage and attaches it to the recipe. Shared by the full
 * recipe form and the simple one; throws when the upload or the attachment fails.
 */
export async function uploadRecipeImage(
  file: File,
  recipeId: Id<"recipes">,
  generateUploadUrl: () => Promise<string>,
  setRecipeImage: (args: { recipeId: Id<"recipes">; storageId: Id<"_storage"> }) => Promise<unknown>,
) {
  const response = await fetch(await generateUploadUrl(), {
    method: "POST",
    headers: { "Content-Type": file.type },
    body: file,
  })

  if (!response.ok) throw new Error(`Upload failed: ${response.status}`)

  const { storageId } = (await response.json()) as { storageId: Id<"_storage"> }

  await setRecipeImage({ recipeId, storageId })
}
