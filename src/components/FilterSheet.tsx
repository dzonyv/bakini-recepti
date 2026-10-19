import { useEffect, useRef, useState } from "react"

import Icon from "./Icon"

export type Difficulty = "EASY" | "MEDIUM" | "HARD"

export type Sort = "newest" | "oldest" | "quickest" | "slowest" | "title"

export type Filters = {
  difficulty: Difficulty | ""

  /** Longest preparation time in minutes, or 0 for any. */
  maxPrepTime: number

  sort: Sort
}

export const NO_FILTERS: Filters = { difficulty: "", maxPrepTime: 0, sort: "newest" }

/** How many filters differ from the defaults, for the badge on the Filters button. */
export function activeFilterCount(filters: Filters) {
  return (filters.difficulty ? 1 : 0) + (filters.maxPrepTime ? 1 : 0) + (filters.sort !== "newest" ? 1 : 0)
}

const DIFFICULTIES: {
  value: Difficulty | ""

  label: string
}[] = [
  { value: "", label: "Sve" },
  { value: "EASY", label: "Lako" },
  { value: "MEDIUM", label: "Srednje" },
  { value: "HARD", label: "Teško" },
]

const TIMES = [
  { value: 30, label: "Do 30 min" },
  { value: 60, label: "Do 1 sat" },
  { value: 120, label: "Do 2 sata" },
  { value: 0, label: "Bilo koliko" },
]

/**
 * Filters in a sheet (from the bottom on phones, centered on wider screens): large buttons
 * instead of typed minutes. Changes apply only on "Prikaži recepte".
 */
export default function FilterSheet({
  initial,
  onApply,
  onClose,
}: {
  initial: Filters

  onApply: (filters: Filters) => void

  onClose: () => void
}) {
  const [draft, setDraft] = useState(initial)

  const closeButton = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    closeButton.current?.focus()

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose()
    }

    document.addEventListener("keydown", closeOnEscape)

    return () => document.removeEventListener("keydown", closeOnEscape)
  }, [onClose])

  return (
    <div className="sheet-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="sheet" role="dialog" aria-modal="true" aria-labelledby="filters-title">
        <div className="sheet-handle" aria-hidden="true" />
        <div className="sheet-head">
          <h2 id="filters-title">Filteri</h2>
          <button
            ref={closeButton}
            type="button"
            className="round-button"
            aria-label="Zatvori filtere"
            onClick={onClose}
          >
            <Icon name="x" size={22} />
          </button>
        </div>

        <fieldset>
          <legend>Težina</legend>
          <div className="choice-grid">
            {DIFFICULTIES.map((item) => (
              <button
                key={item.value || "all"}
                type="button"
                aria-pressed={draft.difficulty === item.value}
                onClick={() => setDraft((old) => ({ ...old, difficulty: item.value }))}
              >
                {item.label}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend>Vreme pripreme</legend>
          <div className="choice-grid">
            {TIMES.map((item) => (
              <button
                key={item.value}
                type="button"
                aria-pressed={draft.maxPrepTime === item.value}
                onClick={() => setDraft((old) => ({ ...old, maxPrepTime: item.value }))}
              >
                {item.label}
              </button>
            ))}
          </div>
        </fieldset>

        <label>
          Redosled
          <select
            value={draft.sort}
            onChange={(event) => setDraft((old) => ({ ...old, sort: event.target.value as Sort }))}
          >
            <option value="newest">Najnoviji prvo</option>
            <option value="oldest">Najstariji prvo</option>
            <option value="quickest">Najbrža priprema</option>
            <option value="slowest">Najduža priprema</option>
            <option value="title">Po nazivu (A–Ž)</option>
          </select>
        </label>

        <div className="sheet-actions">
          <button type="button" onClick={() => setDraft(NO_FILTERS)}>
            Poništi
          </button>
          <button type="button" className="primary" onClick={() => onApply(draft)}>
            Prikaži recepte
          </button>
        </div>
      </section>
    </div>
  )
}
