import type { Doc } from "../_generated/dataModel"
import type { QueryCtx } from "../_generated/server"

/** Display address: the uploaded photo when there is one, otherwise the stored address. */
export async function recipeImageUrl(ctx: QueryCtx, recipe: Doc<"recipes">) {
  return recipe.imageId ? await ctx.storage.getUrl(recipe.imageId) : recipe.imageUrl
}
