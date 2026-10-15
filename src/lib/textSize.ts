// Text size is a per-device preference (older members often want larger text on their own
// phone only), so it lives in localStorage rather than in the account.
export type TextSize = "normal" | "large" | "largest"

const KEY = "bakini-recepti:text-size"

const SIZES: TextSize[] = ["normal", "large", "largest"]

export function readTextSize(): TextSize {
  try {
    const value = localStorage.getItem(KEY)
    return SIZES.includes(value as TextSize) ? (value as TextSize) : "normal"
  } catch {
    return "normal"
  }
}

/** Applies the size to the page (CSS scales it) and remembers it on this device. */
export function applyTextSize(size: TextSize, remember = true) {
  document.documentElement.dataset.textSize = size
  if (!remember) return
  try {
    localStorage.setItem(KEY, size)
  } catch {
    // Storage can be unavailable (private mode); the size still applies until reload.
  }
}
