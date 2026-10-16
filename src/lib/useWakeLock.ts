import { useEffect } from "react"

/** Browsers without the Screen Wake Lock API (older iPhones) simply never offer the option. */
export function wakeLockSupported() {
  return typeof navigator !== "undefined" && "wakeLock" in navigator
}

/**
 * Keeps the screen on while `active` is true. The browser drops the lock whenever the tab is
 * hidden, so it is requested again when the user comes back.
 */
export default function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !wakeLockSupported()) return

    let lock: WakeLockSentinel | undefined
    let cancelled = false

    const request = async () => {
      if (document.visibilityState !== "visible") return
      try {
        const next = await navigator.wakeLock.request("screen")
        if (cancelled) void next.release()
        else lock = next
      } catch {
        // Refused (e.g. battery saver): the screen just turns off as usual.
      }
    }

    void request()
    document.addEventListener("visibilitychange", request)
    return () => {
      cancelled = true
      document.removeEventListener("visibilitychange", request)
      void lock?.release()
    }
  }, [active])
}
