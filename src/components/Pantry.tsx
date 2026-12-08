import { useMutation, useQuery } from "convex/react"
import { useState } from "react"

import { api } from "../../convex/_generated/api"
import type { Id } from "../../convex/_generated/dataModel"
import { normalize } from "../../convex/lib/normalize"
import { convexErrorMessage } from "../lib/errors"
import usePages from "../lib/usePages"
import Icon from "./Icon"
import IncompleteNotice from "./IncompleteNotice"
import RecipeImage from "./RecipeImage"
import { useConfirm } from "./ConfirmDialog"

const MAX_OPTIONS = 20

const PAGE = 24

export default function Pantry({ onOpen }: { onOpen: (id: string) => void }) {
  const catalog = useQuery(api.ingredients.list)

  const items = useQuery(api.pantry.list)

  const [pages, setPages] = useState(1)

  const suggestions = usePages(api.pantry.suggestions, {}, PAGE, pages, (item) => item.recipeId)

  const setItem = useMutation(api.pantry.set)

  const clear = useMutation(api.pantry.clear)

  const confirm = useConfirm()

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

  const change = (ingredientId: Id<"ingredients">, inPantry: boolean) => run(() => setItem({ ingredientId, inPantry }))

  const key = normalize(search)

  const options = (catalog ?? [])
    .filter(
      (item) => !items?.some((saved) => saved.ingredientId === item.id) && (!key || normalize(item.name).includes(key)),
    )
    .slice(0, MAX_OPTIONS)

  return (
    <section className="pantry-page">
      {/* Inside the Kitchen screen, whose tab already says "Ostava". */}
      <h2 className="sr-only">Moja ostava</h2>
      <p className="muted pantry-intro">
        Označite šta imate kod kuće, a aplikacija predlaže recepte za koje vam nedostaje najmanje. Ostava je samo vaša i
        ne pamti količine.
      </p>

      <section className="panel pantry-panel" aria-labelledby="pantry-items-title">
        <h2 id="pantry-items-title">
          Šta imam kod kuće{items && items.length > 0 && <span className="count-pill">{items.length}</span>}
        </h2>
        {items === undefined ? (
          <p role="status">Učitavanje ostave…</p>
        ) : items.length === 0 ? (
          <p className="muted">Ostava je prazna. Potražite sastojak ispod i dodajte ga.</p>
        ) : (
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
                  <Icon name="x" size={18} />
                </button>
              </li>
            ))}
          </ul>
        )}

        <label className="search-field">
          <Icon name="search" size={24} />
          <span className="sr-only">Pretraga sastojaka</span>
          <input
            value={search}
            maxLength={100}
            placeholder="Dodajte sastojak, npr. jaja…"
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        {catalog === undefined ? (
          <p role="status">Učitavanje sastojaka…</p>
        ) : (
          <div className="ingredient-options pantry-options">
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
        {items !== undefined && items.length > 0 && (
          <button
            type="button"
            className="link-button"
            disabled={busy}
            onClick={async () => {
              if (await confirm({ title: "Isprazniti celu ostavu?", confirmLabel: "Da, isprazni", danger: true }))
                void run(() => clear())
            }}
          >
            Isprazni ostavu
          </button>
        )}
      </section>

      <h2 className="pantry-suggestions-title">Šta mogu da skuvam</h2>
      {suggestions?.incomplete && (
        <IncompleteNotice>
          Neki recepti su veoma dugački, pa su predlozi napravljeni od dela kolekcije.
        </IncompleteNotice>
      )}
      {suggestions === undefined ? (
        <p role="status">Učitavanje predloga…</p>
      ) : suggestions.items.length === 0 ? (
        <div className="panel empty">
          <Icon name="leaf" size={50} />
          <p>
            {items?.length
              ? "Nijedan recept ne koristi sastojke iz vaše ostave."
              : "Dodajte sastojke u ostavu da biste dobili predloge."}
          </p>
        </div>
      ) : (
        <>
          <div className="suggestion-list">
            {suggestions.items.map((item) => (
              <article className="suggestion" key={item.recipeId}>
                <RecipeImage imageUrl={item.imageUrl} alt="" className="suggestion-image" decorative />
                <div className="suggestion-body">
                  <h3>{item.title}</h3>
                  <p className={item.matchPercent === 100 ? "match-text is-complete" : "match-text"}>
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
                    className="primary"
                    aria-label={`Pogledaj recept: ${item.title}`}
                    onClick={() => onOpen(item.recipeId)}
                  >
                    Pogledaj recept
                  </button>
                </div>
              </article>
            ))}
          </div>
          {suggestions.hasMore && (
            <div className="pagination">
              <button type="button" onClick={() => setPages((value) => value + 1)}>
                Još predloga
              </button>
            </div>
          )}
        </>
      )}
    </section>
  )
}
