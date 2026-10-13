import { useEffect, useState } from "react"
import { api } from "../api/client"
import type { Ingredient, Page } from "../api/types"
import Feedback from "./Feedback"

type PantryItem = { ingredientId: number; name: string }
type Suggestion = {
  recipeId: number
  title: string
  matchedCount: number
  totalCount: number
  matchPercent: number
  missingIngredients: string[]
}

export default function Pantry({ onOpen }: { onOpen: (id: number) => void }) {
  const [items, setItems] = useState<PantryItem[]>([])
  const [suggestions, setSuggestions] = useState<Page<Suggestion>>()
  const [search, setSearch] = useState("")
  const [results, setResults] = useState<Ingredient[]>([])
  const [page, setPage] = useState(0)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>()

  async function load(targetPage = page) {
    setLoading(true)
    setError(undefined)
    try {
      const [saved, ranked] = await Promise.all([
        api.request<PantryItem[]>("/pantry"),
        api.request<Page<Suggestion>>(
          `/pantry/suggestions?page=${targetPage}&size=10`,
        ),
      ])
      setItems(saved)
      setSuggestions(ranked)
      setPage(targetPage)
    } catch (cause) {
      setError(cause)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load(0)
  }, [])

  async function find() {
    setError(undefined)
    try {
      const found = await api.request<Page<Ingredient>>(
        `/ingredients?q=${encodeURIComponent(search.trim())}&size=20`,
      )
      setResults(found.content)
    } catch (cause) {
      setError(cause)
    }
  }

  async function change(id: number, add: boolean) {
    if (busy) return
    setBusy(true)
    setError(undefined)
    try {
      await api.request<void>(`/pantry/${id}`, {
        method: add ? "PUT" : "DELETE",
      })
      await load(0)
    } catch (cause) {
      setError(cause)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section>
      <h1>Moja ostava</h1>
      <p className="muted">
        Ostava se čuva na vašem nalogu. Predlozi porede samo prisustvo
        sastojaka, bez količina i konverzija jedinica.
      </p>
      <form
        className="panel search-row"
        onSubmit={(event) => {
          event.preventDefault()
          void find()
        }}
      >
        <label>
          Pretraži katalog sastojaka
          <input
            value={search}
            maxLength={100}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <button type="submit" disabled={busy}>
          Traži
        </button>
      </form>
      {results.length > 0 && (
        <div
          className="panel ingredient-options"
          aria-label="Rezultati pretrage"
        >
          {results.map((item) => (
            <button
              key={item.id}
              disabled={
                busy || items.some((saved) => saved.ingredientId === item.id)
              }
              onClick={() => void change(item.id, true)}
            >
              + {item.name}
            </button>
          ))}
        </div>
      )}
      {loading && <p role="status">Učitavanje ostave i predloga…</p>}
      {!loading && (
        <>
          <h2>Sačuvani sastojci</h2>
          {items.length === 0 ? (
            <p className="panel">
              Ostava je prazna. Dodajte sastojke iz kataloga.
            </p>
          ) : (
            <ul className="panel ingredients">
              {items.map((item) => (
                <li key={item.ingredientId}>
                  {item.name}{" "}
                  <button
                    disabled={busy}
                    aria-label={`Ukloni ${item.name}`}
                    onClick={() => void change(item.ingredientId, false)}
                  >
                    Ukloni
                  </button>
                </li>
              ))}
            </ul>
          )}
          <h2>Predlozi recepata</h2>
          {suggestions?.content.length === 0 && (
            <p className="panel">Još nema recepata za predlog.</p>
          )}
          <div className="recipe-grid">
            {suggestions?.content.map((item) => (
              <article className="panel" key={item.recipeId}>
                <h3>{item.title}</h3>
                <p>
                  {item.matchedCount} od {item.totalCount} sastojaka ·{" "}
                  {item.matchPercent}%
                </p>
                <p className="muted">
                  {item.missingIngredients.length
                    ? `Nedostaju: ${item.missingIngredients.join(", ")}`
                    : "Svi sastojci su u ostavi."}
                </p>
                <button onClick={() => onOpen(item.recipeId)}>
                  Pogledaj recept
                </button>
              </article>
            ))}
          </div>
          {suggestions && suggestions.totalPages > 1 && (
            <div className="pagination">
              <button
                disabled={loading || page === 0}
                onClick={() => void load(page - 1)}
              >
                Prethodna
              </button>
              <span>
                {page + 1} / {suggestions.totalPages}
              </span>
              <button
                disabled={loading || suggestions.last}
                onClick={() => void load(page + 1)}
              >
                Sledeća
              </button>
            </div>
          )}
        </>
      )}
      {error !== undefined && (
        <Feedback error={error} retry={() => void load()} />
      )}
    </section>
  )
}
