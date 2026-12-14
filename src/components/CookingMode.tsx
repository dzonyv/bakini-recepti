import { useEffect, useRef, useState } from "react"

import useWakeLock from "../lib/useWakeLock"
import Icon from "./Icon"
import { StepText, TimerList } from "./Timers"

export type CookingIngredient = {
  key: number
  amount: string
  name: string
  note: string | null
}

/**
 * Full-screen cooking view: first the ingredients to get ready, then one step per page in large
 * text. The screen stays on the whole time.
 */
export default function CookingMode({
  recipeId,
  title,
  ingredients,
  steps,
  onClose,
}: {
  recipeId: string

  title: string

  ingredients: CookingIngredient[]

  steps: string[]

  onClose: () => void
}) {
  // Page 0 lists the ingredients; page n shows step n.
  const [page, setPage] = useState(ingredients.length > 0 ? 0 : 1)

  const dialog = useRef<HTMLDivElement>(null)

  const last = steps.length

  const first = ingredients.length > 0 ? 0 : 1

  // Someone may save the recipe with fewer steps while it is being cooked: the view stays on the
  // last step that still exists and says that the recipe changed.
  const [stepCount, setStepCount] = useState(last)

  const [changed, setChanged] = useState(false)

  if (stepCount !== last) {
    setStepCount(last)
    setChanged(true)
    if (page > last) setPage(Math.max(last, first))
  }

  const current = Math.max(Math.min(page, last), first)

  useEffect(() => {
    if (!changed) return
    const clear = window.setTimeout(() => setChanged(false), 5000)
    return () => window.clearTimeout(clear)
  }, [changed, last])

  useWakeLock(true)

  useEffect(() => {
    const returnFocus = document.activeElement
    const overflow = document.body.style.overflow
    // The recipe underneath must not scroll while the cooking view covers it; its timers show
    // inside the cooking view instead of floating over the buttons.
    document.body.style.overflow = "hidden"
    document.body.classList.add("cooking-open")
    return () => {
      document.body.style.overflow = overflow
      document.body.classList.remove("cooking-open")
      if (returnFocus instanceof HTMLElement) returnFocus.focus()
    }
  }, [])

  useEffect(() => {
    // Screen readers start reading the new page; the buttons keep their place.
    dialog.current?.querySelector<HTMLElement>(".cooking-page")?.focus()
  }, [page])

  useEffect(() => {
    const keys = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose()
      if (event.key === "ArrowRight") setPage((old) => Math.min(old + 1, last))
      if (event.key === "ArrowLeft") setPage((old) => Math.max(Math.min(old, last) - 1, first))
    }
    document.addEventListener("keydown", keys)
    return () => document.removeEventListener("keydown", keys)
  }, [onClose, last, first])

  return (
    <div className="cooking" role="dialog" aria-modal="true" aria-label={`Kuvanje: ${title}`} ref={dialog}>
      <header className="cooking-header">
        <p>{title}</p>
        <button type="button" className="cooking-close" aria-label="Zatvori kuvanje" onClick={onClose}>
          <Icon name="x" size={26} />
        </button>
      </header>

      <div className="cooking-progress" aria-hidden="true">
        <span style={{ width: `${(current / Math.max(last, 1)) * 100}%` }} />
      </div>

      {changed && (
        <p role="status" className="timer-notice">
          Recept je izmenjen.
        </p>
      )}

      <section className="cooking-page" tabIndex={-1} aria-live="polite">
        {current === 0 ? (
          <>
            <h2>Pripremite sastojke</h2>
            <ul className="cooking-ingredients">
              {ingredients.map((item) => (
                <li key={item.key}>
                  {item.amount && <strong>{item.amount}</strong>}
                  <span>
                    {item.name}
                    {item.note && <span className="muted"> — {item.note}</span>}
                  </span>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <>
            <h2>
              Korak {current} od {last}
            </h2>
            <p className="cooking-step pre-wrap">
              <StepText text={steps[current - 1] ?? ""} recipeId={recipeId} title={title} step={current} />
            </p>
          </>
        )}
      </section>

      <TimerList className="cooking-timers" />

      <footer className="cooking-actions">
        <button type="button" disabled={current === first} onClick={() => setPage(current - 1)}>
          <Icon name="arrowLeft" size={22} />
          Prethodni
        </button>
        {current < last ? (
          <button type="button" className="primary" onClick={() => setPage(current + 1)}>
            {current === 0 ? "Počni" : "Sledeći"}
            <Icon name="arrowRight" size={22} />
          </button>
        ) : (
          <button type="button" className="primary" onClick={onClose}>
            <Icon name="check" size={22} />
            Gotovo
          </button>
        )}
      </footer>
    </div>
  )
}
