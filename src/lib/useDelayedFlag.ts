import { useEffect, useState } from "react"

/**
 * False for the first `delay` milliseconds, then true. Loading indicators wait this long so a
 * fast load never flashes them.
 */
export default function useDelayedFlag(delay: number): boolean {
  const [visible, setVisible] = useState(delay <= 0)

  useEffect(() => {
    if (delay <= 0) return
    const timer = window.setTimeout(() => setVisible(true), delay)
    return () => window.clearTimeout(timer)
  }, [delay])

  return visible
}
