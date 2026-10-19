import { v } from "convex/values"

import { mutation, query } from "./_generated/server"
import { fail, requireUser } from "./lib/access"
import { MAX_SERVINGS, roundQuantity } from "./lib/quantity"
import { addRecipeToShopping, MAX_ITEMS, shoppingItemsOf } from "./lib/shopping"

const MAX_NAME = 100

const MAX_UNIT = 20

const MAX_QUANTITY = 100000

/** The caller's shopping list: lines still to buy first, in the order they were added. */
export const list = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx)
    const items = await ctx.db
      .query("shoppingItems")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .take(MAX_ITEMS)
    return items
      .sort((left, right) => Number(left.checked) - Number(right.checked) || left._creationTime - right._creationTime)
      .map((item) => ({
        id: item._id,
        name: item.name,
        quantity: item.quantity,
        unit: item.unit,
        recipes: item.recipes,
        checked: item.checked,
      }))
  },
})

/** A line typed by hand ("Hleb", "2 l mleka" is written as name, quantity and unit). */
export const add = mutation({
  args: {
    name: v.string(),
    quantity: v.optional(v.union(v.number(), v.null())),
    unit: v.optional(v.union(v.string(), v.null())),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx)
    const name = args.name.trim()
    if (!name || name.length > MAX_NAME) fail("VALIDATION_FAILED", `Naziv mora imati od 1 do ${MAX_NAME} znakova.`)
    const quantity = args.quantity ?? null
    if (quantity !== null && (!Number.isFinite(quantity) || quantity <= 0 || quantity > MAX_QUANTITY))
      fail("VALIDATION_FAILED", `Količina mora biti veća od 0 i najviše ${MAX_QUANTITY}.`)
    const unit = args.unit?.trim() || null
    if (unit !== null && unit.length > MAX_UNIT)
      fail("VALIDATION_FAILED", `Jedinica može imati najviše ${MAX_UNIT} znakova.`)
    if ((await shoppingItemsOf(ctx, user._id)).length >= MAX_ITEMS)
      fail("CONFLICT", `Spisak je pun (${MAX_ITEMS} stavki). Obrišite kupljeno pa pokušajte ponovo.`)
    return await ctx.db.insert("shoppingItems", {
      userId: user._id,
      name,
      quantity: quantity === null ? null : roundQuantity(quantity),
      unit,
      recipes: [],
      checked: false,
    })
  },
})

/** Puts a recipe's ingredients on the list for the chosen servings, skipping the pantry. */
export const addRecipe = mutation({
  args: { recipeId: v.id("recipes"), servings: v.number() },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx)
    if (!Number.isInteger(args.servings) || args.servings < 1 || args.servings > MAX_SERVINGS)
      fail("VALIDATION_FAILED", `Broj porcija mora biti od 1 do ${MAX_SERVINGS}.`)
    const recipe = await ctx.db.get(args.recipeId)
    if (!recipe) fail("NOT_FOUND", "Recept ne postoji.")
    return await addRecipeToShopping(ctx, user._id, recipe, args.servings)
  },
})

/** Marks a line bought or not bought. */
export const setChecked = mutation({
  args: { id: v.id("shoppingItems"), checked: v.boolean() },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx)
    const item = await ctx.db.get(args.id)
    if (!item || item.userId !== user._id) fail("NOT_FOUND", "Stavka ne postoji.")
    await ctx.db.patch(args.id, { checked: args.checked })
  },
})

export const remove = mutation({
  args: { id: v.id("shoppingItems") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx)
    const item = await ctx.db.get(args.id)
    if (!item || item.userId !== user._id) fail("NOT_FOUND", "Stavka ne postoji.")
    await ctx.db.delete(args.id)
  },
})

/** Removes the bought lines and reports how many went. */
export const clearChecked = mutation({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx)
    const bought = (await shoppingItemsOf(ctx, user._id)).filter((item) => item.checked)
    for (const item of bought) await ctx.db.delete(item._id)
    return bought.length
  },
})
