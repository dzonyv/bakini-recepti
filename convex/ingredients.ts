import { query } from "./_generated/server"
import { requireUser } from "./lib/access"

// The shared catalog stays small (tens to a few hundred items), so the form loads it whole
// and filters locally while typing.
const MAX_CATALOG = 2000

export const list = query({
  args: {},
  handler: async (ctx) => {
    await requireUser(ctx)
    const ingredients = await ctx.db.query("ingredients").take(MAX_CATALOG)
    return ingredients
      .map((ingredient) => ({ id: ingredient._id, name: ingredient.name }))
      .sort((left, right) => left.name.localeCompare(right.name, "sr-Latn"))
  },
})
