import { useEffect, useRef } from "react"

import { WHATS_NEW } from "../help/whatsNew"
import Icon from "./Icon"

const SEEN = "whatsNewSeen"

/**
 * Whether this device should see the current "Šta je novo". A first visit only records it:
 * someone new to the app needs the guide, not a list of changes.
 */
export function whatsNewPending(firstVisit: boolean) {
  try {
    if (localStorage.getItem(SEEN) === WHATS_NEW.id) return false
    if (firstVisit) {
      localStorage.setItem(SEEN, WHATS_NEW.id)
      return false
    }
    return true
  } catch {
    return false
  }
}

function markSeen() {
  try {
    localStorage.setItem(SEEN, WHATS_NEW.id)
  } catch {
    // Storage blocked: it may show once more.
  }
}

/** A bottom sheet with the newest features, shown once per device after an update. */
export default function WhatsNew({
  onClose,
  onHelp,
}: {
  onClose: () => void

  onHelp: (topic: string) => void
}) {
  const ok = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    ok.current?.focus()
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
        <ul>
          {WHATS_NEW.items.map((item) => (
            <li key={item.title}>
              <Icon name={item.icon} size={26} />
              <span>
                <strong>{item.title}</strong>
                <span className="muted">{item.text}</span>
              </span>
            </li>
          ))}
        </ul>
        <div className="whats-new-actions">
          <button
            type="button"
            onClick={() => {
              markSeen()
              onHelp(WHATS_NEW.items[0].topic)
            }}
          >
            Više u Pomoći
          </button>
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
