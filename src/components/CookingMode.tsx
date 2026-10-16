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
  title,
  ingredients,
  steps,
  onClose,
}: {
  title: string

  ingredients: CookingIngredient[]

  steps: string[]

  onClose: () => void
}) {
  // Page 0 lists the ingredients; page n shows step n.
  const [page, setPage] = useState(ingredients.length > 0 ? 0 : 1)

  const dialog = useRef<HTMLDivElement>(null)

  const last = steps.length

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
      if (event.key === "ArrowRight") setPage((current) => Math.min(current + 1, last))
      if (event.key === "ArrowLeft") setPage((current) => Math.max(current - 1, ingredients.length > 0 ? 0 : 1))
    }
    document.addEventListener("keydown", keys)
    return () => document.removeEventListener("keydown", keys)
  }, [onClose, last, ingredients.length])

  const first = ingredients.length > 0 ? 0 : 1

  return (
    <div className="cooking" role="dialog" aria-modal="true" aria-label={`Kuvanje: ${title}`} ref={dialog}>
      <header className="cooking-header">
        <p>{title}</p>
        <button type="button" className="cooking-close" aria-label="Zatvori kuvanje" onClick={onClose}>
          <Icon name="x" size={26} />
        </button>
      </header>

      <div className="cooking-progress" aria-hidden="true">
        <span style={{ width: `${(page / Math.max(last, 1)) * 100}%` }} />
      </div>

      <section className="cooking-page" tabIndex={-1} aria-live="polite">
        {page === 0 ? (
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
              Korak {page} od {last}
            </h2>
            <p className="cooking-step pre-wrap">
              <StepText text={steps[page - 1]} label={`${title}, korak ${page}`} />
            </p>
          </>
        )}
      </section>

      <TimerList className="cooking-timers" />

      <footer className="cooking-actions">
        <button type="button" disabled={page === first} onClick={() => setPage(page - 1)}>
          <Icon name="arrowLeft" size={22} />
          Prethodni
        </button>
        {page < last ? (
          <button type="button" className="primary" onClick={() => setPage(page + 1)}>
            {page === 0 ? "Počni" : "Sledeći"}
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
