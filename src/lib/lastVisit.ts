const LAST_VISIT = "lastVisitAt"

const BASELINE = "visitBaselineAt"

/**
 * When this device last opened the app before the current visit, or null on its first visit
 * (then nothing is "Novo"). The first load in a tab records the visit; reloads in the same tab
 * keep the same baseline, so the badges do not vanish on a refresh.
 */
export function visitBaseline(now = Date.now()): number | null {
  try {
    const kept = sessionStorage.getItem(BASELINE)
    if (kept !== null) return kept === "" ? null : Number(kept)

    const previous = localStorage.getItem(LAST_VISIT)
    const baseline = previous !== null && Number.isFinite(Number(previous)) ? Number(previous) : null
    sessionStorage.setItem(BASELINE, baseline === null ? "" : String(baseline))
    localStorage.setItem(LAST_VISIT, String(now))
    return baseline
  } catch {
    // Storage blocked (private mode): no "Novo" badges rather than all of them.
    return null
  }
}
