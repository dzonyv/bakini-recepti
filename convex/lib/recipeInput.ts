import { v, type Infer } from "convex/values"

import type { Doc, Id } from "../_generated/dataModel"
import type { MutationCtx } from "../_generated/server"
import { difficulty } from "../schema"
import { fail } from "./access"
import { hasAtMostThreeDecimals, MAX_SERVINGS, roundQuantity } from "./quantity"

// The Spring Boot limits, except servings: scaling and the shopping list stop at 99.
export const LIMITS = {
  title: 160,
  description: 2000,
  prepTimeMinutes: 10080,
  servings: MAX_SERVINGS,
  ingredients: 200,
  quantity: 9999999.999,
  unit: 32,
  note: 255,
  steps: 100,
  instruction: 2000,
  imageUrl: 2048,
} as const

export const recipeInput = v.object({
  title: v.string(),
  description: v.union(v.string(), v.null()),
  categoryId: v.id("categories"),
  prepTimeMinutes: v.number(),
  servings: v.number(),
  difficulty,
  imageUrl: v.union(v.string(), v.null()),
  ingredients: v.array(
    v.object({
      ingredientId: v.id("ingredients"),
      quantity: v.union(v.number(), v.null()),
      unit: v.union(v.string(), v.null()),
      note: v.union(v.string(), v.null()),
    }),
  ),
  steps: v.array(v.string()),
})

export type RecipeInput = Infer<typeof recipeInput>

function text(value: string | null, max: number, field: string): string | null {
  const trimmed = value?.trim() ?? ""
  if (trimmed.length > max) fail("VALIDATION_FAILED", `${field} može imati najviše ${max} karaktera.`)
  return trimmed || null
}

function wholeNumber(value: number, max: number, field: string) {
  if (!Number.isInteger(value) || value < 1 || value > max)
    fail("VALIDATION_FAILED", `${field} mora biti ceo broj od 1 do ${max}.`)
  return value
}

/**
 * Validates and normalizes recipe content. `current` is the recipe being edited: it may keep
 * its own category even after an administrator deactivated it.
 */
export async function cleanRecipeInput(ctx: MutationCtx, input: RecipeInput, current?: Doc<"recipes">) {
  const title = text(input.title, LIMITS.title, "Naziv")
  if (!title) fail("VALIDATION_FAILED", "Unesite naziv recepta.")

  const category = await ctx.db.get(input.categoryId)
  if (!category) fail("VALIDATION_FAILED", "Izabrana kategorija ne postoji.")
  if (!category.active && category._id !== current?.categoryId)
    fail("VALIDATION_FAILED", "Izabrana kategorija nije aktivna.")

  // Photos are uploaded (images.ts). An address cannot be set any more, so a member cannot make
  // others load a picture from their own server; an edit may only keep or remove the stored one.
  const imageUrl = text(input.imageUrl, LIMITS.imageUrl, "Adresa slike")
  if (imageUrl && imageUrl !== current?.imageUrl)
    fail("VALIDATION_FAILED", "Adresa slike se više ne može uneti. Dodajte fotografiju iz forme recepta.")

  if (input.ingredients.length < 1 || input.ingredients.length > LIMITS.ingredients)
    fail("VALIDATION_FAILED", `Recept mora imati od 1 do ${LIMITS.ingredients} sastojaka.`)
  const ingredients = []
  for (const line of input.ingredients) {
    if (!(await ctx.db.get(line.ingredientId))) fail("VALIDATION_FAILED", "Sastojak ne postoji u katalogu.")
    const quantity = line.quantity
    if (
      quantity !== null &&
      (!Number.isFinite(quantity) || quantity <= 0 || quantity > LIMITS.quantity || !hasAtMostThreeDecimals(quantity))
    )
      fail("VALIDATION_FAILED", "Količina mora biti pozitivan broj sa najviše tri decimale.")
    ingredients.push({
      ingredientId: line.ingredientId as Id<"ingredients">,
      quantity: quantity === null ? null : roundQuantity(quantity),
      unit: text(line.unit, LIMITS.unit, "Jedinica"),
      note: text(line.note, LIMITS.note, "Napomena"),
    })
  }

  if (input.steps.length < 1 || input.steps.length > LIMITS.steps)
    fail("VALIDATION_FAILED", `Recept mora imati od 1 do ${LIMITS.steps} koraka.`)
  const steps = input.steps.map((step) => {
    const instruction = text(step, LIMITS.instruction, "Korak")
    if (!instruction) fail("VALIDATION_FAILED", "Svaki korak mora imati tekst.")
    return instruction
  })

  return {
    title,
    description: text(input.description, LIMITS.description, "Opis"),
    categoryId: category._id,
    prepTimeMinutes: wholeNumber(input.prepTimeMinutes, LIMITS.prepTimeMinutes, "Vreme pripreme"),
    // A recipe saved before the limit of 99 may keep its own number of servings.
    servings:
      current && input.servings === current.servings && current.servings > LIMITS.servings
        ? current.servings
        : wholeNumber(input.servings, LIMITS.servings, "Broj porcija"),
    difficulty: input.difficulty,
    imageUrl,
    ingredients,
    steps,
  }
}
