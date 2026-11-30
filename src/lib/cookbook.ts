import { MAX_COOKBOOK_RECIPES } from "../../convex/lib/cookbook"

export { MAX_COOKBOOK_RECIPES }

/** What the cookbook needs to order a recipe into its chapter. */
export type CookbookEntry = {
  id: string

  title: string

  category: {
    name: string

    displayOrder: number
  } | null
}

export type CookbookChapter<Recipe extends CookbookEntry> = {
  name: string

  recipes: {
    number: number

    recipe: Recipe
  }[]
}

const NO_CATEGORY = "Ostalo"

/**
 * Chapters of the printed cookbook: categories in the app's order, recipes by title within each
 * chapter, numbered 1…N in the order they are printed. Recipes without a category come last.
 */
export function arrangeCookbook<Recipe extends CookbookEntry>(recipes: readonly Recipe[]): CookbookChapter<Recipe>[] {
  const sorted = [...recipes].sort(
    (left, right) =>
      (left.category?.displayOrder ?? Number.MAX_SAFE_INTEGER) -
        (right.category?.displayOrder ?? Number.MAX_SAFE_INTEGER) ||
      (left.category?.name ?? "").localeCompare(right.category?.name ?? "", "sr-Latn") ||
      left.title.localeCompare(right.title, "sr-Latn"),
  )
  const chapters: CookbookChapter<Recipe>[] = []
  sorted.forEach((recipe, index) => {
    const name = recipe.category?.name ?? NO_CATEGORY
    let chapter = chapters.at(-1)
    if (!chapter || chapter.name !== name) {
      chapter = { name, recipes: [] }
      chapters.push(chapter)
    }
    chapter.recipes.push({ number: index + 1, recipe })
  })
  return chapters
}

/** "1 recept", "3 recepta", "5 recepata", "22 recepta". */
export function recipeCountLabel(count: number) {
  const ones = count % 10
  const tens = count % 100
  const word =
    ones === 1 && tens !== 11 ? "recept" : ones >= 2 && ones <= 4 && (tens < 12 || tens > 14) ? "recepta" : "recepata"
  return `${count} ${word}`
}

/** "Kuvar porodice Prezime" from "Ime Prezime"; a single name gives "Porodični kuvar". */
export function defaultCookbookTitle(displayName: string) {
  const words = displayName.trim().split(/\s+/).filter(Boolean)
  return words.length > 1 ? `Kuvar porodice ${words.at(-1)}` : "Porodični kuvar"
}

const MONTHS = [
  "januar",
  "februar",
  "mart",
  "april",
  "maj",
  "jun",
  "jul",
  "avgust",
  "septembar",
  "oktobar",
  "novembar",
  "decembar",
]

/** "decembar 2026." for the cover. */
export function coverDate(date = new Date()) {
  return `${MONTHS[date.getMonth()]} ${date.getFullYear()}.`
}

export const MAX_TITLE_LENGTH = 80

export const MAX_DEDICATION_LENGTH = 300

const SELECTION_KEY = "bakini-recepti:cookbook"

export type CookbookSettings = {
  ids: string[]

  title?: string

  dedication: string

  photos: boolean
}

/** The member's choice survives a reload and a visit to a recipe, for this tab only. */
export function readCookbookSettings(): CookbookSettings {
  try {
    const saved = JSON.parse(sessionStorage.getItem(SELECTION_KEY) ?? "null") as Partial<CookbookSettings> | null
    if (saved && Array.isArray(saved.ids))
      return {
        ids: saved.ids.filter((id): id is string => typeof id === "string").slice(0, MAX_COOKBOOK_RECIPES),
        title: typeof saved.title === "string" ? saved.title.slice(0, MAX_TITLE_LENGTH) : undefined,
        dedication: typeof saved.dedication === "string" ? saved.dedication.slice(0, MAX_DEDICATION_LENGTH) : "",
        photos: saved.photos !== false,
      }
  } catch {
    // Storage can be unavailable or hold something else; start empty.
  }
  return { ids: [], dedication: "", photos: true }
}

export function saveCookbookSettings(settings: CookbookSettings) {
  try {
    sessionStorage.setItem(SELECTION_KEY, JSON.stringify(settings))
  } catch {
    // Storage can be unavailable; the choice then lasts while the screen is open.
  }
}

/**
 * Waits until every photo in the booklet has loaded or failed, at most `timeoutMs`, reporting
 * progress, so the printout does not show empty frames. Returns how many photos are ready.
 */
export async function waitForImages(
  root: ParentNode,
  onProgress: (done: number, total: number) => void,
  timeoutMs = 10000,
) {
  const images = Array.from(root.querySelectorAll("img"))
  let done = 0
  onProgress(done, images.length)
  const settle = (image: HTMLImageElement) =>
    (image.complete ? Promise.resolve() : image.decode().catch(() => undefined)).then(() => {
      done++
      onProgress(done, images.length)
    })
  await Promise.race([Promise.all(images.map(settle)), new Promise((resolve) => setTimeout(resolve, timeoutMs))])
  return done
}
