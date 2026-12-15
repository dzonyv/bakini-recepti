import { useMutation, useQuery } from "convex/react"
import { useCallback, useDeferredValue, useEffect, useRef, useState } from "react"

import { api } from "../../convex/_generated/api"
import type { Id } from "../../convex/_generated/dataModel"
import { convexErrorMessage } from "../lib/errors"
import { useRemembered } from "../lib/screenMemory"
import { MAX_SERVINGS, MIN_SERVINGS, servingsLabel } from "../lib/servings"
import usePages from "../lib/usePages"
import { addDays, dayLabel, isoDay, mondayOf, weekLabel } from "../lib/week"
import Icon from "./Icon"
import RecipeImage from "./RecipeImage"

/** The member's own menu for one week, Monday to Sunday. */
export default function MealPlan({ onOpen }: { onOpen: (id: string) => void }) {
  // Coming back from a recipe keeps the week that was shown.
  const [start, setStart] = useRemembered("menu:start", () => mondayOf())

  const week = useQuery(api.mealPlan.week, { start })

  const remove = useMutation(api.mealPlan.remove)

  const saveServings = useMutation(api.mealPlan.setServings)

  // Servings tapped but not yet saved, by entry: quick taps count from the number on screen.
  const [unsaved, setUnsaved] = useState<Readonly<Record<string, number>>>({})

  // The number of the last tap per entry. Servings alone cannot tell taps apart: + − + sends 7, 6, 7.
  const lastTap = useRef<Record<string, number>>({})

  const toShopping = useMutation(api.mealPlan.addWeekToShopping)

  const [picking, setPicking] = useState<string>()

  const closePicker = useCallback(() => setPicking(undefined), [])

  const [status, setStatus] = useState("")

  const [error, setError] = useState("")

  const today = isoDay(new Date())

  // True while the week is going on the shopping list: a second tap would add every amount again.
  const shopping = useRef(false)

  const [shoppingBusy, setShoppingBusy] = useState(false)

  async function weekToShopping() {
    if (shopping.current) return
    shopping.current = true
    setShoppingBusy(true)
    try {
      await run(async () => {
        const result = await toShopping({ start })
        setStatus(
          `Na spisak je dodato ${result.added} sastojaka iz ${result.recipes} recepata.` +
            (result.skipped.length ? ` Preskočeno jer je u ostavi: ${result.skipped.join(", ")}.` : ""),
        )
      })
    } finally {
      shopping.current = false
      setShoppingBusy(false)
    }
  }

  async function changeServings(id: string, servings: number) {
    const tap = (lastTap.current[id] ?? 0) + 1
    lastTap.current[id] = tap
    setUnsaved((current) => ({ ...current, [id]: servings }))
    await run(() => saveServings({ id: id as Id<"mealPlan">, servings }))
    // Only the last tap hands the number back to the saved week; until then it stays on screen.
    if (lastTap.current[id] !== tap) return
    setUnsaved((current) => {
      const { [id]: _saved, ...rest } = current
      void _saved
      return rest
    })
  }

  async function run(action: () => Promise<unknown>) {
    setError("")
    setStatus("")
    try {
      await action()
    } catch (failure) {
      setError(convexErrorMessage(failure))
    }
  }

  const planned = week?.reduce((count, day) => count + day.entries.length, 0) ?? 0

  return (
    <section className="menu-page" aria-labelledby="menu-title">
      <h2 id="menu-title" className="sr-only">
        Jelovnik
      </h2>
      <div className="week-nav">
        <button type="button" aria-label="Prethodna nedelja" onClick={() => setStart(addDays(start, -7))}>
          <Icon name="arrowLeft" size={22} />
        </button>
        <p>
          <strong>{start === mondayOf() ? "Ova nedelja" : weekLabel(start)}</strong>
          {start === mondayOf() && <span className="muted">{weekLabel(start)}</span>}
        </p>
        <button type="button" aria-label="Sledeća nedelja" onClick={() => setStart(addDays(start, 7))}>
          <Icon name="arrowRight" size={22} />
        </button>
      </div>
      {error && (
        <p role="alert" className="notice error">
          {error}
        </p>
      )}
      {status && (
        <p role="status" className="notice">
          {status}
        </p>
      )}
      {week === undefined ? (
        <p role="status">Učitavanje jelovnika…</p>
      ) : (
        <>
          <ol className="menu-days">
            {week.map((day) => (
              <li key={day.day} className={day.day === today ? "is-today" : undefined}>
                <h3>
                  {dayLabel(day.day)}
                  {day.day === today && <span className="today-pill">danas</span>}
                </h3>
                {day.entries.map((entry) => {
                  const servings = unsaved[entry.id] ?? entry.servings
                  const which = `${entry.title}, ${dayLabel(day.day)}`
                  return (
                    <div className="menu-entry" key={entry.id}>
                      <button type="button" className="menu-recipe" onClick={() => onOpen(entry.recipeId)}>
                        <RecipeImage imageUrl={entry.imageUrl} alt="" className="menu-thumb" decorative />
                        <span>{entry.title}</span>
                      </button>
                      <button
                        type="button"
                        className="icon-button"
                        aria-label={`Ukloni ${entry.title} iz jelovnika za ${dayLabel(day.day)}`}
                        onClick={() => void run(() => remove({ id: entry.id as Id<"mealPlan"> }))}
                      >
                        <Icon name="x" size={20} />
                      </button>
                      <div
                        className="servings-stepper menu-servings"
                        role="group"
                        aria-label={`Broj porcija: ${which}`}
                      >
                        <button
                          type="button"
                          aria-label={`Manje porcija: ${which}`}
                          disabled={servings <= MIN_SERVINGS}
                          onClick={() => void changeServings(entry.id, servings - 1)}
                        >
                          <Icon name="minus" size={20} />
                        </button>
                        <output aria-live="polite">
                          {servings} {servingsLabel(servings)}
                        </output>
                        <button
                          type="button"
                          aria-label={`Više porcija: ${which}`}
                          disabled={servings >= MAX_SERVINGS}
                          onClick={() => void changeServings(entry.id, servings + 1)}
                        >
                          <Icon name="plus" size={20} />
                        </button>
                      </div>
                    </div>
                  )
                })}
                <button
                  type="button"
                  className="menu-add"
                  aria-label={`Izaberi jelo za ${dayLabel(day.day)}`}
                  onClick={() => setPicking(day.day)}
                >
                  <Icon name="plus" size={20} />
                  Izaberi jelo
                </button>
              </li>
            ))}
          </ol>
          {planned > 0 && (
            <button
              type="button"
              className="primary menu-to-shopping"
              disabled={shoppingBusy}
              onClick={() => void weekToShopping()}
            >
              <Icon name="check" size={22} />
              Sve na spisak za kupovinu
            </button>
          )}
        </>
      )}
      {picking && <RecipePicker day={picking} onClose={closePicker} />}
    </section>
  )
}

const PICKER_PAGE = 20

/**
 * Chooses a recipe for a day of the menu, at the recipe's own servings, with a search over the
 * whole collection. "Još
 * recepata" continues the search where the previous page stopped, so a recipe behind many very
 * long ones is still reachable.
 */
function RecipePicker({
  day,
  onClose,
}: {
  day: string

  onClose: () => void
}) {
  const [text, setText] = useState("")

  const q = useDeferredValue(text.trim())

  // Pages shown for this search; a new search starts again from one page.
  const [pages, setPages] = useState({ q, count: 1 })
  const count = pages.q === q ? pages.count : 1

  const results = usePages(api.recipes.list, { q: q || undefined }, PICKER_PAGE, count, (recipe) => recipe.id)

  const add = useMutation(api.mealPlan.add)

  const [error, setError] = useState("")

  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const returnFocus = document.activeElement
    input.current?.focus()
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose()
    }
    document.addEventListener("keydown", close)
    return () => {
      document.removeEventListener("keydown", close)
      if (returnFocus instanceof HTMLElement) returnFocus.focus()
    }
  }, [onClose])

  async function choose(recipeId: string) {
    setError("")
    try {
      await add({ day, recipeId: recipeId as Id<"recipes"> })
      onClose()
    } catch (failure) {
      setError(convexErrorMessage(failure))
    }
  }

  return (
    <div className="dialog-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="dialog picker" role="dialog" aria-modal="true" aria-labelledby="picker-title">
        <div className="picker-head">
          <h2 id="picker-title">{dayLabel(day)}</h2>
          <button type="button" className="icon-button" aria-label="Zatvori" onClick={onClose}>
            <Icon name="x" size={22} />
          </button>
        </div>
        <label>
          <span className="sr-only">Pretraga recepata</span>
          <input
            ref={input}
            type="search"
            value={text}
            maxLength={100}
            placeholder="Potražite recept…"
            onChange={(event) => setText(event.target.value)}
          />
        </label>
        {error && (
          <p role="alert" className="notice error">
            {error}
          </p>
        )}
        {results === undefined ? (
          <p role="status">Učitavanje recepata…</p>
        ) : results.items.length === 0 && !results.hasMore ? (
          <p>Nema recepata za ovu pretragu.</p>
        ) : (
          <>
            {results.items.length === 0 && (
              <p className="muted">Pregledan je deo recepata, a ovde još nema pogodaka. „Još recepata” traži dalje.</p>
            )}
            <ul className="picker-results">
              {results.items.map((recipe) => (
                <li key={recipe.id}>
                  <button type="button" onClick={() => void choose(recipe.id)}>
                    <RecipeImage imageUrl={recipe.imageUrl} alt="" className="menu-thumb" decorative />
                    <span>{recipe.title}</span>
                  </button>
                </li>
              ))}
            </ul>
            {results.hasMore && (
              <div className="pagination">
                <button type="button" onClick={() => setPages({ q, count: count + 1 })}>
                  Još recepata
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
