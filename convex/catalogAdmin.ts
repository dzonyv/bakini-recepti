import { v } from "convex/values"

import { mutation, query, type MutationCtx } from "./_generated/server"
import { fail, requireAdmin } from "./lib/access"
import { slugify } from "./lib/normalize"
import { readBudget } from "./lib/recipeInput"

const MAX_NAME = 100

const MAX_DISPLAY_ORDER = 100000

/** Trims and collapses spaces; the name must contain a letter or digit. */
function cleanName(raw: string) {
  const name = raw.trim().replace(/\s+/g, " ")
  if (name.length > MAX_NAME) fail("VALIDATION_FAILED", `Naziv može imati najviše ${MAX_NAME} karaktera.`)
  const key = slugify(name)
  if (!key) fail("VALIDATION_FAILED", "Naziv mora sadržati slova ili cifre.")
  return { name, key }
}

function cleanOrder(value: number) {
  if (!Number.isInteger(value) || value < 0 || value > MAX_DISPLAY_ORDER)
    fail("VALIDATION_FAILED", `Redosled mora biti ceo broj od 0 do ${MAX_DISPLAY_ORDER}.`)
  return value
}

async function categoryWithSlug(ctx: MutationCtx, slug: string) {
  return await ctx.db
    .query("categories")
    .withIndex("by_slug", (q) => q.eq("slug", slug))
    .unique()
}

async function ingredientWithKey(ctx: MutationCtx, key: string) {
  return await ctx.db
    .query("ingredients")
    .withIndex("by_normalized_name", (q) => q.eq("normalizedName", key))
    .unique()
}

/** Every category, including inactive ones, in display order. */
export const categories = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx)
    const categories = await ctx.db.query("categories").withIndex("by_display_order").collect()
    return categories.map((category) => ({
      id: category._id,
      name: category.name,
      slug: category.slug,
      active: category.active,
      displayOrder: category.displayOrder,
    }))
  },
})

export const createCategory = mutation({
  args: { name: v.string() },
  handler: async (ctx, args) => {
    await requireAdmin(ctx)
    const { name, key } = cleanName(args.name)
    if (await categoryWithSlug(ctx, key)) fail("CONFLICT", "Kategorija sa tim nazivom već postoji.")
    const last = await ctx.db.query("categories").withIndex("by_display_order").order("desc").first()
    return await ctx.db.insert("categories", {
      name,
      slug: key,
      displayOrder: Math.min((last?.displayOrder ?? 0) + 10, MAX_DISPLAY_ORDER),
      active: true,
    })
  },
})

/** Renames, reorders or (de)activates a category. The slug follows the name. */
export const updateCategory = mutation({
  args: { id: v.id("categories"), name: v.string(), displayOrder: v.number(), active: v.boolean() },
  handler: async (ctx, args) => {
    await requireAdmin(ctx)
    if (!(await ctx.db.get(args.id))) fail("NOT_FOUND", "Kategorija ne postoji.")
    const { name, key } = cleanName(args.name)
    const owner = await categoryWithSlug(ctx, key)
    if (owner && owner._id !== args.id) fail("CONFLICT", "Kategorija sa tim nazivom već postoji.")
    await ctx.db.patch(args.id, { name, slug: key, displayOrder: cleanOrder(args.displayOrder), active: args.active })
  },
})

/** Deletes an unused category; a used one should be deactivated instead. */
export const deleteCategory = mutation({
  args: { id: v.id("categories") },
  handler: async (ctx, args) => {
    await requireAdmin(ctx)
    if (!(await ctx.db.get(args.id))) fail("NOT_FOUND", "Kategorija ne postoji.")
    const used = await ctx.db
      .query("recipes")
      .withIndex("by_category", (q) => q.eq("categoryId", args.id))
      .first()
    if (used) fail("CONFLICT", "Kategorija se koristi u receptima. Isključite je umesto brisanja.")
    await ctx.db.delete(args.id)
  },
})

export const createIngredient = mutation({
  args: { name: v.string() },
  handler: async (ctx, args) => {
    await requireAdmin(ctx)
    const { name, key } = cleanName(args.name)
    if (await ingredientWithKey(ctx, key)) fail("CONFLICT", "Sastojak sa tim nazivom već postoji.")
    return await ctx.db.insert("ingredients", { name, normalizedName: key })
  },
})

export const renameIngredient = mutation({
  args: { id: v.id("ingredients"), name: v.string() },
  handler: async (ctx, args) => {
    await requireAdmin(ctx)
    if (!(await ctx.db.get(args.id))) fail("NOT_FOUND", "Sastojak ne postoji.")
    const { name, key } = cleanName(args.name)
    const owner = await ingredientWithKey(ctx, key)
    if (owner && owner._id !== args.id) fail("CONFLICT", "Sastojak sa tim nazivom već postoji.")
    await ctx.db.patch(args.id, { name, normalizedName: key })
  },
})

/**
 * Deletes an ingredient no recipe uses, removing it from members' pantries. Recipes embed
 * their lines, so this scans them.
 */
export const deleteIngredient = mutation({
  args: { id: v.id("ingredients") },
  handler: async (ctx, args) => {
    await requireAdmin(ctx)
    if (!(await ctx.db.get(args.id))) fail("NOT_FOUND", "Sastojak ne postoji.")
    // The read budget keeps a very large collection from failing with Convex's own error.
    const spend = readBudget()
    let exhausted = false
    for await (const recipe of ctx.db.query("recipes")) {
      if (exhausted)
        fail("CONFLICT", "Recepata ima previše da bi se proverilo da li se sastojak koristi, pa nije obrisan.")
      if (recipe.ingredients.some((line) => line.ingredientId === args.id))
        fail("CONFLICT", `Sastojak se koristi u receptu „${recipe.title}”.`)
      exhausted = !spend(recipe)
    }
    // Pantries only record presence, so an unused ingredient simply leaves them too.
    const inPantries = await ctx.db
      .query("pantry")
      .withIndex("by_ingredient", (q) => q.eq("ingredientId", args.id))
      .collect()
    for (const item of inPantries) await ctx.db.delete(item._id)
    await ctx.db.delete(args.id)
  },
})
