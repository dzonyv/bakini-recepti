import type { Doc, Id } from "../_generated/dataModel"
import type { MutationCtx } from "../_generated/server"
import { fail } from "./access"

/** A shopping list never needs more lines than this. */
export const MAX_ITEMS = 300

/** Recipe titles remembered per line ("za: Prebranac, Sarma"). */
const MAX_SOURCES = 5

/** Same rounding as the recipe screen: whole numbers from 100, one decimal from 10, else two. */
export function scaleQuantity(quantity: number, servings: number, target: number) {
  if (servings <= 0 || target === servings) return quantity
  const value = (quantity * target) / servings
  const digits = value >= 100 ? 0 : value >= 10 ? 1 : 2
  return Number(value.toFixed(digits))
}

function sameUnit(left: string | null, right: string | null) {
  return (left ?? "").trim().toLowerCase() === (right ?? "").trim().toLowerCase()
}

export async function shoppingItemsOf(ctx: MutationCtx, userId: Id<"users">) {
  return await ctx.db
    .query("shoppingItems")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .take(MAX_ITEMS + 1)
}

/**
 * Adds a recipe's ingredients (for `servings`) to the member's shopping list. Ingredients in the
 * member's pantry are skipped; a line for the same ingredient and unit that is not yet bought
 * grows instead of repeating.
 */
export async function addRecipeToShopping(
  ctx: MutationCtx,
  userId: Id<"users">,
  recipe: Doc<"recipes">,
  servings: number,
) {
  const pantry = new Set(
    (
      await ctx.db
        .query("pantry")
        .withIndex("by_user_ingredient", (q) => q.eq("userId", userId))
        .collect()
    ).map((item) => item.ingredientId),
  )
  const items = await shoppingItemsOf(ctx, userId)
  let count = items.length
  let added = 0
  const skipped: string[] = []

  for (const line of recipe.ingredients) {
    const ingredient = await ctx.db.get(line.ingredientId)
    const name = ingredient?.name ?? "Nepoznat sastojak"
    if (pantry.has(line.ingredientId)) {
      if (!skipped.includes(name)) skipped.push(name)
      continue
    }
    const quantity = line.quantity === null ? null : scaleQuantity(line.quantity, recipe.servings, servings)
    const existing = items.find(
      (item) => !item.checked && item.ingredientId === line.ingredientId && sameUnit(item.unit, line.unit),
    )
    if (existing) {
      const merged = {
        quantity:
          existing.quantity === null ? quantity : quantity === null ? existing.quantity : Number((existing.quantity + quantity).toFixed(2)),
        recipes: existing.recipes.includes(recipe.title)
          ? existing.recipes
          : [...existing.recipes, recipe.title].slice(-MAX_SOURCES),
      }
      await ctx.db.patch(existing._id, merged)
      Object.assign(existing, merged)
    } else {
      if (count >= MAX_ITEMS) fail("CONFLICT", `Spisak je pun (${MAX_ITEMS} stavki). Obrišite kupljeno pa pokušajte ponovo.`)
      const id = await ctx.db.insert("shoppingItems", {
        userId,
        name,
        ingredientId: line.ingredientId,
        quantity,
        unit: line.unit,
        recipes: [recipe.title],
        checked: false,
      })
      items.push((await ctx.db.get(id))!)
      count++
    }
    added++
  }
  return { added, skipped }
}
