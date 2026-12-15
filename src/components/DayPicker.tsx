import { useEffect, useRef } from "react"

import { addDays, dayLabel, isoDay } from "../lib/week"
import Icon from "./Icon"

/** Picks one of the next seven days, starting today, for the weekly menu. */
export default function DayPicker({
  title,
  note,
  onPick,
  onClose,
}: {
  title: string

  /** A line under the title, such as how many servings are planned. */
  note?: string

  onPick: (day: string) => void

  onClose: () => void
}) {
  const first = useRef<HTMLButtonElement>(null)

  const today = isoDay(new Date())

  useEffect(() => {
    const returnFocus = document.activeElement
    first.current?.focus()
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose()
    }
    document.addEventListener("keydown", close)
    return () => {
      document.removeEventListener("keydown", close)
      if (returnFocus instanceof HTMLElement) returnFocus.focus()
    }
  }, [onClose])

  return (
    <div className="dialog-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div
        className="dialog picker"
        role="dialog"
        aria-modal="true"
        aria-labelledby="day-picker-title"
        aria-describedby={note ? "day-picker-note" : undefined}
      >
        <div className="picker-head">
          <h2 id="day-picker-title">{title}</h2>
          <button type="button" className="icon-button" aria-label="Zatvori" onClick={onClose}>
            <Icon name="x" size={22} />
          </button>
        </div>
        {note && (
          <p id="day-picker-note" className="day-picker-note">
            {note}
          </p>
        )}
        <div className="day-choices">
          {Array.from({ length: 7 }, (_, index) => addDays(today, index)).map((day, index) => (
            <button key={day} ref={index === 0 ? first : undefined} type="button" onClick={() => onPick(day)}>
              {index === 0 ? `Danas (${dayLabel(day)})` : index === 1 ? `Sutra (${dayLabel(day)})` : dayLabel(day)}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
