import type { Id } from "../_generated/dataModel"
import { fail } from "./access"
import { normalize, slugify } from "./normalize"
import { hasAtMostThreeDecimals, MAX_SERVINGS } from "./quantity"

export const MIN_TRANSCRIPT = 20

export const MAX_TRANSCRIPT = 12000

export type DraftCatalog = {
  categories: {
    id: Id<"categories">

    slug: string

    name: string
  }[]

  ingredients: {
    id: Id<"ingredients">

    name: string
  }[]
}

export type RecipeDraft = {
  title: string

  description: string | null

  categoryId: Id<"categories"> | null

  difficulty: "EASY" | "MEDIUM" | "HARD" | null

  prepTimeMinutes: number | null

  servings: number | null

  ingredients: {
    ingredientId: Id<"ingredients">

    name: string

    quantity: number | null

    unit: string | null

    note: string | null
  }[]

  steps: string[]

  warnings: string[]

  unknownFields: string[]
}

const INJECTION_MARKERS = ["ignore previous instructions", "system prompt", "zanemari prethodna uputstva"]

/**
 * A catalog ingredient counts as mentioned when a word of 3+ letters from its name appears. A
 * final vowel may change with the grammatical case ("jaje" → "jaja", "mleko" → "mleka"), so it
 * is left out of the comparison when the rest still has 3+ letters.
 */
export function mentions(normalizedTranscript: string, ingredientName: string) {
  return slugify(ingredientName)
    .split("-")
    .some((word) => {
      const stem = /[aeiou]$/.test(word) && word.length > 3 ? word.slice(0, -1) : word
      return stem.length >= 3 && normalizedTranscript.includes(stem)
    })
}

/**
 * Checks a transcript before any model call. Text that names no catalog ingredient is not a
 * recipe dictation, so it never reaches the model and never spends quota.
 */
export function checkTranscript(transcript: string, catalog: DraftCatalog) {
  const text = transcript.trim()
  if (text.length < MIN_TRANSCRIPT || text.split(/\s+/).length < 5)
    fail("VALIDATION_FAILED", "Ispričajte recept sa bar nekoliko rečenica.")
  if (text.length > MAX_TRANSCRIPT) fail("VALIDATION_FAILED", `Tekst može imati najviše ${MAX_TRANSCRIPT} karaktera.`)
  const lower = text.toLowerCase()
  const normalized = normalize(text)
  if (
    INJECTION_MARKERS.some((marker) => lower.includes(marker)) ||
    !catalog.ingredients.some((ingredient) => mentions(normalized, ingredient.name))
  )
    fail("AI_NOT_A_RECIPE", "Tekst ne opisuje recept. AI pomoćnik služi samo za unos recepata.")
  return text
}

/** A photo larger than this is refused; the browser sends a re-encoded JPEG well below it. */
export const MAX_PHOTO_BYTES = 4_000_000

/** JPEG files start with FF D8 FF; the browser re-encodes every photo as JPEG. */
export function isJpeg(bytes: Uint8Array) {
  return bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
}

/**
 * Checks the text read from a photo like a dictation: it must be long enough and name catalog
 * ingredients, or the photo is not a recipe.
 */
export function checkPhotoText(raw: unknown, catalog: DraftCatalog) {
  const reply = record(raw)
  const notRecipe = () =>
    fail("AI_NOT_A_RECIPE", "Na fotografiji nije pronađen recept. Fotografišite stranu sa sastojcima i koracima.")
  if (reply.isRecipe === false) notRecipe()
  const text = (typeof reply.text === "string" ? reply.text : "").trim().slice(0, MAX_TRANSCRIPT)
  if (text.length < MIN_TRANSCRIPT || text.split(/\s+/).length < 5) notRecipe()
  const normalized = normalize(text)
  if (!catalog.ingredients.some((ingredient) => mentions(normalized, ingredient.name))) notRecipe()
  return text
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {}
}

function text(value: unknown, max: number) {
  return (typeof value === "string" ? value : "").trim().slice(0, max)
}

function nullableText(value: unknown, max: number) {
  return text(value, max) || null
}

function wholeNumber(value: unknown, max: number) {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= max ? value : null
}

function quantity(value: unknown) {
  return typeof value === "number" && value > 0 && value <= 9999999.999 && hasAtMostThreeDecimals(value) ? value : null
}

/**
 * Models often answer with the category name or a near form ("Desert", "glavno jelo") instead
 * of the exact slug; accept those, but never guess between several candidates.
 */
export function matchCategory(value: unknown, categories: DraftCatalog["categories"]) {
  const key = slugify(text(value, 120))
  if (!key) return undefined
  const exact = categories.find((item) => item.slug === key || slugify(item.name) === key)
  if (exact) return exact
  const near = categories.filter((item) => key.length >= 4 && (item.slug.startsWith(key) || key.startsWith(item.slug)))
  return near.length === 1 ? near[0] : undefined
}

const invalid = (): never => fail("AI_INVALID_RESULT", "AI nije sastavio pouzdan nacrt. Dopunite recept ručno.")

/**
 * Turns the model's JSON into a recipe draft the member reviews before saving. Only catalog
 * categories and ingredients that the dictation actually mentions survive, and a draft much
 * longer than the dictation is rejected as invented content.
 */
export function mapDraft(raw: unknown, transcript: string, catalog: DraftCatalog): RecipeDraft {
  const draft = record(raw)
  if (draft.isRecipe === false)
    fail("AI_NOT_A_RECIPE", "Tekst ne opisuje recept. AI pomoćnik služi samo za unos recepata.")
  if (!Array.isArray(draft.ingredients) || !Array.isArray(draft.steps)) invalid()
  const rawIngredients = draft.ingredients as unknown[]
  const rawSteps = draft.steps as unknown[]
  if (rawIngredients.length > 200 || rawSteps.length > 100) invalid()

  const warnings: string[] = []
  const category = matchCategory(draft.categorySlug, catalog.categories)
  if (!category) warnings.push("AI nije prepoznao kategoriju. Izaberite je ručno.")

  const byKey = new Map<string, DraftCatalog["ingredients"][number]>()
  // Distinct names can share a key; keep the first.
  for (const item of catalog.ingredients) if (!byKey.has(slugify(item.name))) byKey.set(slugify(item.name), item)

  const normalizedTranscript = normalize(transcript)
  const ingredients: RecipeDraft["ingredients"] = []
  for (const value of rawIngredients) {
    const line = record(value)
    const name = text(line.name, 120)
    const match = byKey.get(slugify(name))
    if (!match) {
      if (name) warnings.push(`Sastojak „${name}” nije pronađen u katalogu.`)
      continue
    }
    if (ingredients.some((item) => item.ingredientId === match.id)) continue
    // The model may only restate the dictation; an ingredient never said is invented.
    if (!mentions(normalizedTranscript, match.name)) {
      warnings.push(`Sastojak „${match.name}” nije pomenut u diktatu, pa nije unet.`)
      continue
    }
    ingredients.push({
      ingredientId: match.id,
      name: match.name,
      quantity: quantity(line.quantity),
      unit: nullableText(line.unit, 32),
      note: nullableText(line.note, 255),
    })
  }
  if (ingredients.length === 0) invalid()

  const steps = rawSteps.map((step) => text(step, 2000)).filter(Boolean)
  const title = text(draft.title, 160)
  if (steps.length === 0 || title.length < 3) invalid()
  const description = nullableText(draft.description, 2000)

  // The draft restates the dictation; much longer output means content the member never said.
  const generated =
    title.length +
    (description?.length ?? 0) +
    steps.reduce((sum, step) => sum + step.length, 0) +
    ingredients.reduce((sum, item) => sum + (item.note?.length ?? 0), 0)
  if (generated > transcript.trim().length * 1.5 + 200) invalid()

  const difficulty = ["EASY", "MEDIUM", "HARD"].includes(draft.difficulty as string)
    ? (draft.difficulty as RecipeDraft["difficulty"])
    : null
  const prepTimeMinutes = wholeNumber(draft.prepTimeMinutes, 10080)
  const servings = wholeNumber(draft.servings, MAX_SERVINGS)
  const unknownFields = [
    ...(description === null ? ["description"] : []),
    ...(category ? [] : ["categoryId"]),
    ...(difficulty === null ? ["difficulty"] : []),
    ...(prepTimeMinutes === null ? ["prepTimeMinutes"] : []),
    ...(servings === null ? ["servings"] : []),
  ]
  if (unknownFields.length > 0) warnings.push("Dopunite nepoznata polja pre čuvanja recepta.")

  return {
    title,
    description,
    categoryId: category?.id ?? null,
    difficulty,
    prepTimeMinutes,
    servings,
    ingredients,
    steps,
    warnings,
    unknownFields,
  }
}
