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

/**
 * Splits saved recipes into those to keep (newest first, at most `MAX_OFFLINE_RECIPES`, none older
 * than `MAX_OFFLINE_AGE_MS`) and the ids to delete.
 */
export function pruneOffline<T>(entries: readonly OfflineEntry<T>[], now: number) {
  const sorted = [...entries].sort((a, b) => b.savedAt - a.savedAt)
  const keep: OfflineEntry<T>[] = []
  const drop: string[] = []
  for (const entry of sorted) {
    if (keep.length < MAX_OFFLINE_RECIPES && now - entry.savedAt <= MAX_OFFLINE_AGE_MS) keep.push(entry)
    else drop.push(entry.id)
  }
  return { keep, drop }
}

/** The cache belongs to one account; another account signing in on the device must not see it. */
export function ownerChanged(stored: string | undefined, current: string) {
  return stored !== undefined && stored !== current
}
