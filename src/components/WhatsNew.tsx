import { useEffect, useRef } from "react"

import { WHATS_NEW } from "../help/whatsNew"
import Icon from "./Icon"

const SEEN = "whatsNewSeen"

/** Before releases had versions, the 1.0.0 news was stored under this id. */
const LEGACY_SEEN: Record<string, string> = { "2026-10-16-kuhinja": "1.0.0" }

const latest = WHATS_NEW[0]

/**
 * Whether this device should see the newest "Šta je novo". A first visit only records it:
 * someone new to the app needs the guide, not a list of changes.
 */
export function whatsNewPending(firstVisit: boolean) {
  try {
    const seen = localStorage.getItem(SEEN)
    if ((seen && (LEGACY_SEEN[seen] ?? seen)) === latest.version) return false
    if (firstVisit) {
      localStorage.setItem(SEEN, latest.version)
      return false
    }
    return true
  } catch {
    return false
  }
}

function markSeen() {
  try {
    localStorage.setItem(SEEN, latest.version)
  } catch {
    // Storage blocked: it may show once more.
  }
}

/**
 * A bottom sheet with the newest features, shown once per device after an update. With `history`
 * (the version in the footer) it lists every release, newest first.
 */
export default function WhatsNew({
  history = false,
  onClose,
  onHelp,
}: {
  history?: boolean

  onClose: () => void

  onHelp: (topic: string) => void
}) {
  const ok = useRef<HTMLButtonElement>(null)

  const releases = history ? WHATS_NEW : [latest]

  const topic = latest.items.find((item) => item.topic)?.topic

  useEffect(() => {
    // The button is below the news: scrolling to it would open a long list at its end.
    ok.current?.focus({ preventScroll: true })
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        markSeen()
        onClose()
      }
    }
    document.addEventListener("keydown", close)
    return () => document.removeEventListener("keydown", close)
  }, [onClose])

  return (
    <div className="dialog-backdrop">
      <div className="dialog whats-new" role="dialog" aria-modal="true" aria-labelledby="whats-new-title">
        <h2 id="whats-new-title">Šta je novo</h2>
        {releases.map((release) => (
          <section key={release.version}>
            <h3>Verzija {release.version}</h3>
            <ul>
              {release.items.map((item) => (
                <li key={item.title}>
                  <Icon name={item.icon} size={26} />
                  <span>
                    <strong>{item.title}</strong>
                    <span className="muted">{item.text}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))}
        <div className="whats-new-actions">
          {!history && topic && (
            <button
              type="button"
              onClick={() => {
                markSeen()
                onHelp(topic)
              }}
            >
              Više u Pomoći
            </button>
          )}
          <button
            ref={ok}
            type="button"
            className="primary"
            onClick={() => {
              markSeen()
              onClose()
            }}
          >
            U redu
          </button>
        </div>
      </div>
    </div>
  )
}
