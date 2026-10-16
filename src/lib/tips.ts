const SEEN = "tipsSeen"

function read(): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(SEEN) ?? "[]")
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : []
  } catch {
    return []
  }
}

/** Whether this device has already dismissed the tip. */
export function tipSeen(id: string) {
  return read().includes(id)
}

export function markTipSeen(id: string) {
  try {
    const seen = read()
    if (!seen.includes(id)) localStorage.setItem(SEEN, JSON.stringify([...seen, id]))
  } catch {
    // Storage blocked: the tip simply shows again next time.
  }
}
