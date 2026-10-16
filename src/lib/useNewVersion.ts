import { useEffect, useState } from "react"

const CHECK_INTERVAL_MS = 10 * 60 * 1000

/** Production builds know their own version; the dev server has no version.json to compare. */
const runningVersion = import.meta.env.PROD ? import.meta.env.VITE_APP_VERSION : undefined

/**
 * True once the server has a newer build than the one running in this tab. Checks every ten
 * minutes while the tab is visible and whenever the user returns to it; network errors simply
 * wait for the next check.
 */
export default function useNewVersion(
  current: string | undefined = runningVersion,
  intervalMs = CHECK_INTERVAL_MS,
): boolean {
  const [available, setAvailable] = useState(false)

  useEffect(() => {
    if (!current || available) return

    let cancelled = false

    const check = async () => {
      if (document.visibilityState === "hidden") return
      try {
        const response = await fetch(`${import.meta.env.BASE_URL}version.json`, { cache: "no-store" })
        if (!response.ok) return
        const data: unknown = await response.json()
        const version =
          typeof data === "object" && data !== null && "version" in data ? data.version : undefined
        if (!cancelled && typeof version === "string" && version !== current) setAvailable(true)
      } catch {
        // Offline or a half-finished deploy: the next check tries again.
      }
    }

    const timer = window.setInterval(() => void check(), intervalMs)
    const onVisible = () => void check()
    document.addEventListener("visibilitychange", onVisible)
    return () => {
      cancelled = true
      window.clearInterval(timer)
      document.removeEventListener("visibilitychange", onVisible)
    }
  }, [current, available, intervalMs])

  return available
}
