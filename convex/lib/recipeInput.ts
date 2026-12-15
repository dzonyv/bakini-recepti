import { getConvexSize, v, type Infer } from "convex/values"

import type { Doc, Id } from "../_generated/dataModel"
import type { MutationCtx } from "../_generated/server"
import { difficulty } from "../schema"
import { fail } from "./access"
import { hasAtMostThreeDecimals, MAX_SERVINGS, roundQuantity } from "./quantity"

// The Spring Boot limits, except servings: scaling and the shopping list stop at 99.
export const LIMITS = {
  title: 160,
  origin: 80,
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

/**
 * The most text one recipe may hold in total: title, description, steps, and units and notes of
 * its ingredients. The per-field limits alone would allow about 400,000 characters (100 steps of
 * 2,000), which is enough for a few dozen recipes to exhaust a query's 16 MiB read limit. A long
 * real family recipe (a 1,000-character description and 30 steps of 300 characters) has about
 * 11,000 characters, so 20,000 leaves room while capping a document at roughly 90 KiB: at most
 * 60,000 bytes of text (3 bytes per character), a 2,048-character image address and 200
 * ingredient lines of about 100 bytes each. Units, notes and the origin ("Baka Mila") count
 * because members type them.
 */
export const MAX_RECIPE_TEXT = 20000

type RecipeText = {
  title: string
  // Missing on recipes saved before the field existed.
  origin?: string | null
  description: string | null
  ingredients: { unit: string | null; note: string | null }[]
  steps: string[]
}

/** Characters of member-typed text in a recipe, as `MAX_RECIPE_TEXT` counts them. */
export function recipeTextLength(recipe: RecipeText) {
  let length = recipe.title.length + (recipe.origin?.length ?? 0) + (recipe.description?.length ?? 0)
  for (const line of recipe.ingredients) length += (line.unit?.length ?? 0) + (line.note?.length ?? 0)
  for (const step of recipe.steps) length += step.length
  return length
}

function utf8Bytes(value: string | null | undefined) {
  if (!value) return 0
  let bytes = 0
  // Each UTF-16 unit is at most 3 bytes of UTF-8; a surrogate pair counts 6 for its 4.
  for (let index = 0; index < value.length; index++) {
    const code = value.charCodeAt(index)
    bytes += code < 0x80 ? 1 : code < 0x800 ? 2 : 3
  }
  return bytes
}

/**
 * An upper bound of what reading the recipe costs against Convex's read limit: its UTF-8 text
 * plus generous room for ids, numbers and field names. Works for recipes saved before
 * `MAX_RECIPE_TEXT` too, so scans can stop before one oversized recipe after another breaks them.
 */
export function recipeReadBytes(recipe: RecipeText & { imageUrl: string | null }) {
  let bytes =
    512 +
    utf8Bytes(recipe.title) +
    utf8Bytes(recipe.origin) +
    utf8Bytes(recipe.description) +
    utf8Bytes(recipe.imageUrl)
  for (const line of recipe.ingredients) bytes += 160 + utf8Bytes(line.unit) + utf8Bytes(line.note)
  for (const step of recipe.steps) bytes += 16 + utf8Bytes(step)
  return bytes
}

/**
 * Bytes of recipes one query or mutation reads while scanning the collection. Convex stops a
 * function at 16 MiB; the remaining 4 MiB cover categories, the ingredient catalog, favorites
 * and the one recipe read past the budget (at most 1 MiB). A real collection of about 5 KB per
 * recipe fits about 2,400 recipes, more than any scan here looks at.
 */
export const RECIPE_SCAN_BYTES = 12 * 1024 * 1024

/**
 * Counts the recipes a scan reads. `spend(recipe)` returns false once the budget is used up,
 * and the scan stops after that recipe.
 */
export function readBudget(bytes = RECIPE_SCAN_BYTES) {
  let left = bytes
  return (recipe: Doc<"recipes">) => {
    left -= recipeReadBytes(recipe)
    return left > 0
  }
}

/** "20.000": Serbian thousands separator for messages. */
export function formatCount(value: number) {
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ".")
}

export const recipeInput = v.object({
  title: v.string(),
  /**
   * Who the recipe comes from; empty text clears it. Optional so an app version from before the
   * field (still open or cached on a phone) keeps saving: when it is left out, an edit keeps the
   * stored origin instead of erasing what the author typed on another device.
   */
  origin: v.optional(v.string()),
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

/** One line of text: spaces, tabs and line breaks in a row become one space. */
function originText(value: string) {
  const origin = value.replace(/\s+/g, " ").trim()
  if (origin.length > LIMITS.origin)
    fail("VALIDATION_FAILED", `Polje „Od koga je recept” može imati najviše ${LIMITS.origin} znakova.`)
  return origin || undefined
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

  const origin = input.origin === undefined ? current?.origin : originText(input.origin)
  const description = text(input.description, LIMITS.description, "Opis")
  const length = recipeTextLength({ title, origin, description, ingredients, steps })
  if (length > MAX_RECIPE_TEXT) {
    // A recipe saved before the limit may stay as long as it is, but must not grow in characters.
    const saved = current ? recipeTextLength(current) : 0
    if (length > saved)
      fail(
        "VALIDATION_FAILED",
        saved > MAX_RECIPE_TEXT
          ? `Ovaj recept je sačuvan pre ograničenja od ${formatCount(MAX_RECIPE_TEXT)} znakova i ne može da postane duži od ${formatCount(saved)}. Sada ima ${formatCount(length)}.`
          : `Recept može imati najviše ${formatCount(MAX_RECIPE_TEXT)} znakova teksta ukupno (naziv, poreklo, opis, jedinice, napomene i koraci), a ovaj ima ${formatCount(length)}. Skratite opis ili korake.`,
      )
  }

  const content = {
    title,
    // Undefined removes the field: a patch drops it, an insert leaves it out.
    origin,
    description,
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
  // Nor in size, which is what scans pay for: the same number of characters takes more bytes
  // with letters like "č" (two) or "€" (three), and a quantity or a longer difficulty adds a few.
  // getConvexSize is how Convex itself counts a document.
  if (length > MAX_RECIPE_TEXT && current && getConvexSize({ ...current, ...content }) > getConvexSize(current))
    fail(
      "VALIDATION_FAILED",
      `Ovaj recept je sačuvan pre ograničenja od ${formatCount(MAX_RECIPE_TEXT)} znakova i izmena bi ga povećala: slova kao č, ć, š, ž i đ i posebni znakovi zauzimaju više mesta. Skratite opis ili korake.`,
    )
  return content
}
