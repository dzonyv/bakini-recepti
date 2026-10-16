import { useState, type ReactNode } from "react"

import { markTipSeen, tipSeen } from "../lib/tips"
import Icon from "./Icon"

/**
 * A one-time hint right where a feature lives. "Razumem" hides it for good on this device; a
 * screen shows at most one tip (pass the first unseen one).
 */
export default function Tip({
  id,
  children,
}: {
  id: string

  children: ReactNode
}) {
  const [hidden, setHidden] = useState(() => tipSeen(id))

  if (hidden) return null

  return (
    <aside className="tip" aria-label="Savet">
      <Icon name="bulb" size={24} />
      <p>
        <strong>Savet: </strong>
        {children}
      </p>
      <button
        type="button"
        onClick={() => {
          markTipSeen(id)
          setHidden(true)
        }}
      >
        Razumem
      </button>
    </aside>
  )
}

/** The first tip of `ids` this device has not dismissed yet. */
export function firstUnseenTip<T extends string>(ids: T[]): T | undefined {
  return ids.find((id) => !tipSeen(id))
}
