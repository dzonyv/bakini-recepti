/** Recipes kept on the device for reading without the internet. */
export const MAX_OFFLINE_RECIPES = 30

/** A recipe not opened for this long is dropped; the family may have changed it since. */
export const MAX_OFFLINE_AGE_MS = 30 * 24 * 60 * 60 * 1000

export type OfflineEntry<T> = {
  id: string

  /** When the member last opened the recipe with a connection. */
  savedAt: number

  recipe: T
}

/** Whether a saved recipe is still young enough to show; older copies may be out of date. */
export function isFreshOffline(entry: { savedAt: number }, now: number) {
  return now - entry.savedAt <= MAX_OFFLINE_AGE_MS
}

/**
 * Splits saved recipes into those to keep (newest first, at most `MAX_OFFLINE_RECIPES`, none older
 * than `MAX_OFFLINE_AGE_MS`) and the ids to delete.
 */
export function pruneOffline<T>(entries: readonly OfflineEntry<T>[], now: number) {
  const sorted = [...entries].sort((a, b) => b.savedAt - a.savedAt)
  const keep: OfflineEntry<T>[] = []
  const drop: string[] = []
  for (const entry of sorted) {
    if (keep.length < MAX_OFFLINE_RECIPES && isFreshOffline(entry, now)) keep.push(entry)
    else drop.push(entry.id)
  }
  return { keep, drop }
}

/** The demo photos bundled with the app; the same rule as `isBundledImage` in convex/lib/recipeImage.ts. */
const BUNDLED_IMAGE = /^demo-images\/[a-z0-9-]+\.jpg$/

/**
 * Whether a photo address saved on the device may be loaded: a bundled demo photo or a file in
 * this app's own Convex storage. Copies saved before the server stopped accepting addresses may
 * hold another site's (or another Convex deployment's) address, which would reveal who opened
 * the recipe.
 */
export function isOwnImage(address: string, convexUrl: string | undefined) {
  if (BUNDLED_IMAGE.test(address)) return true
  return Boolean(convexUrl) && address.startsWith(`${convexUrl!.replace(/\/+$/, "")}/api/storage/`)
}

/** A saved recipe with every photo address that fails `isOwnImage` removed. */
export function withOwnImages<T extends { imageUrl: string | null; externalImageUrl: string | null }>(
  recipe: T,
  convexUrl: string | undefined,
): T {
  const own = (address: string | null) => (address !== null && isOwnImage(address, convexUrl) ? address : null)
  const imageUrl = own(recipe.imageUrl)
  const externalImageUrl =
    recipe.externalImageUrl !== null && BUNDLED_IMAGE.test(recipe.externalImageUrl) ? recipe.externalImageUrl : null
  if (imageUrl === recipe.imageUrl && externalImageUrl === recipe.externalImageUrl) return recipe
  return { ...recipe, imageUrl, externalImageUrl }
}

/** The cache belongs to one account; another account signing in on the device must not see it. */
export function ownerChanged(stored: string | undefined, current: string) {
  return stored !== undefined && stored !== current
}
