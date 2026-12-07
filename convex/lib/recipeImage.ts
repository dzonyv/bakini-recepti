import type { Doc } from "../_generated/dataModel"
import type { QueryCtx } from "../_generated/server"

/** The demo photos bundled with the app (`public/demo-images`), served from the app's own origin. */
const BUNDLED_IMAGE = /^demo-images\/[a-z0-9-]+\.jpg$/

/** Whether a stored address points to a photo bundled with the app rather than another site. */
export function isBundledImage(address: string) {
  return BUNDLED_IMAGE.test(address)
}

/**
 * Display address: the uploaded photo when there is one, otherwise a bundled demo photo. An
 * address on another site is never shown: loading it would tell that site who opened the recipe.
 */
export async function recipeImageUrl(ctx: QueryCtx, recipe: Doc<"recipes">) {
  if (recipe.imageId) return await ctx.storage.getUrl(recipe.imageId)
  return recipe.imageUrl !== null && isBundledImage(recipe.imageUrl) ? recipe.imageUrl : null
}
