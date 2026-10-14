import { query } from "./_generated/server"
import { requireUser } from "./lib/access"

export const list = query({
  args: {},
  handler: async (ctx) => {
    await requireUser(ctx)
    const categories = await ctx.db.query("categories").withIndex("by_display_order").collect()
    return categories
      .filter((category) => category.active)
      .map((category) => ({ id: category._id, name: category.name, slug: category.slug }))
  },
})
