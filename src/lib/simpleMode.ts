import { applyTextSize, readTextSize } from "./textSize"

// Simple mode is a per-device preference like the text size: a grandchild turns it on on the
// grandparent's phone, while the same account keeps the full app on other devices.
const KEY = "bakini-recepti:simple-mode"

/** `?prikaz=jednostavan` turns simple mode on, `?prikaz=obican` turns it off. */
const PARAM = "prikaz"

export function readSimpleMode(): boolean {
  try {
    return localStorage.getItem(KEY) === "on"
  } catch {
    return false
  }
}

/**
 * Remembers the choice on this device. Turning simple mode on also raises normal text to "Veća",
 * because the simple screens are meant for members who read small text with difficulty.
 */
export function saveSimpleMode(on: boolean) {
  try {
    if (on) localStorage.setItem(KEY, "on")
    else localStorage.removeItem(KEY)
  } catch {
    // Storage can be unavailable (private mode); the choice then lasts until reload.
  }
  if (on && readTextSize() === "normal") applyTextSize("large")
}

/**
 * Applies a `?prikaz=` link once and removes the parameter from the address, so a later reload
 * or a shared link does not switch the mode again. Returns the mode for the first render.
 */
export function applySimpleModeLink(): boolean {
  const url = new URL(window.location.href)
  const value = url.searchParams.get(PARAM)
  if (value === "jednostavan") saveSimpleMode(true)
  if (value === "obican") saveSimpleMode(false)
  if (value !== null) {
    url.searchParams.delete(PARAM)
    window.history.replaceState(null, "", url.pathname + url.search + url.hash)
  }
  return readSimpleMode()
}
