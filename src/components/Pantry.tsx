import { useMutation, useQuery } from "convex/react"
import { useState } from "react"

import { api } from "../../convex/_generated/api"
import type { Id } from "../../convex/_generated/dataModel"
import { normalize } from "../../convex/lib/normalize"
import { convexErrorMessage } from "../lib/errors"
import Icon from "./Icon"

const MAX_OPTIONS = 20

const PAGE = 24

export default function Pantry({ onOpen }: { onOpen: (id: string) => void }) {
  const catalog = useQuery(api.ingredients.list)

  const items = useQuery(api.pantry.list)

  const [limit, setLimit] = useState(PAGE)

  const suggestions = useQuery(api.pantry.suggestions, { limit })

  const setItem = useMutation(api.pantry.set)

  const clear = useMutation(api.pantry.clear)

  const [search, setSearch] = useState("")

  const [busy, setBusy] = useState(false)

  const [error, setError] = useState("")

  async function run(action: () => Promise<unknown>) {
    setBusy(true)

    setError("")

    try {
      await action()
    } catch (failure) {
      setError(convexErrorMessage(failure))
    } finally {
      setBusy(false)
    }
  }

  const change = (ingredientId: Id<"ingredients">, inPantry: boolean) =>
    run(() => setItem({ ingredientId, inPantry }))

  const key = normalize(search)

  const options = (catalog ?? [])
    .filter(
      (item) =>
        !items?.some((saved) => saved.ingredientId === item.id) &&
        (!key || normalize(item.name).includes(key)),
    )
    .slice(0, MAX_OPTIONS)

  return (
    <section>
      <h1>Moja ostava</h1>
      <p className="muted">
        Označite šta imate kod kuće, a aplikacija predlaže recepte za koje vam
        nedostaje najmanje. Ostava je samo vaša; računa se samo da li sastojak imate, bez
        količina.
      </p>

      <section className="panel" aria-labelledby="pantry-items-title">
        <h2 id="pantry-items-title">Šta imam kod kuće</h2>
        <label>
          Pretraga sastojaka
          <input
            value={search}
            maxLength={100}
            placeholder="npr. brasno, jaja…"
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        {catalog === undefined ? (
          <p role="status">Učitavanje sastojaka…</p>
        ) : (
          <div className="ingredient-options">
            {options.map((item) => (
              <button
                type="button"
                key={item.id}
                disabled={busy}
                onClick={() => {
                  void change(item.id, true)
                  setSearch("")
                }}
              >
                + {item.name}
              </button>
            ))}
            {options.length === 0 && <p>Nema sastojaka za ovu pretragu.</p>}
          </div>
        )}
        {error && (
          <p role="alert" className="notice error">
            {error}
          </p>
        )}
        {items === undefined ? (
          <p role="status">Učitavanje ostave…</p>
        ) : items.length === 0 ? (
          <p className="muted">Ostava je prazna. Dodajte sastojke iz kataloga.</p>
        ) : (
          <>
            <ul className="pantry-items">
              {items.map((item) => (
                <li key={item.ingredientId}>
                  {item.name}
                  <button
                    type="button"
                    disabled={busy}
                    aria-label={`Ukloni iz ostave: ${item.name}`}
                    onClick={() => void change(item.ingredientId, false)}
                  >
                    <Icon name="x" size={16} />
                  </button>
                </li>
              ))}
            </ul>
            <button
              type="button"
              className="danger"
              disabled={busy}
              onClick={() => {
                if (window.confirm("Isprazniti celu ostavu?")) void run(() => clear())
              }}
            >
              Isprazni ostavu
            </button>
          </>
        )}
      </section>

      <h2>Šta mogu da skuvam</h2>
      {suggestions === undefined ? (
        <p role="status">Učitavanje predloga…</p>
      ) : suggestions.items.length === 0 ? (
        <p className="panel muted">
          {items?.length
            ? "Nijedan recept ne koristi sastojke iz vaše ostave."
            : "Dodajte sastojke u ostavu da biste dobili predloge."}
        </p>
      ) : (
        <>
          <div className="recipe-grid">
            {suggestions.items.map((item) => (
              <article className="panel suggestion" key={item.recipeId}>
                <h3>{item.title}</h3>
                <p>
                  Imate {item.matchedCount} od {item.totalCount} sastojaka ({item.matchPercent}%)
                </p>
                <div
                  className="match-bar"
                  role="presentation"
                  style={{ ["--match" as string]: `${item.matchPercent}%` }}
                />
                <p className="muted">
                  {item.missingIngredients.length
                    ? `Nedostaje: ${item.missingIngredients.join(", ")}`
                    : "Imate sve sastojke."}
                </p>
                <button
                  type="button"
                  aria-label={`Pogledaj recept: ${item.title}`}
                  onClick={() => onOpen(item.recipeId)}
                >
                  Pogledaj recept
                </button>
              </article>
            ))}
          </div>
          {suggestions.hasMore && (
            <div className="pagination">
              <button type="button" onClick={() => setLimit((value) => value + PAGE)}>
                Još predloga
              </button>
            </div>
          )}
        </>
      )}
    </section>
  )
}
