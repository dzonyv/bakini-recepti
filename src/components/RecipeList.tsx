import { useState } from "react"

import { api } from "../api/client"

import type { Category, Page, RecipeSummary } from "../api/types"

import useResource from "../hooks/useResource"

import Feedback from "./Feedback"

import RecipeCard from "./RecipeCard"

import Icon from "./Icon"

export default function RecipeList({
  favorites = false,

  home = false,

  onOpen,
}: {
  favorites?: boolean

  home?: boolean

  onOpen: (id: number) => void
}) {
  const [filters, setFilters] = useState({
    q: "",

    category: "",

    difficulty: "",

    minPrepTime: "",

    maxPrepTime: "",

    ingredient: "",

    sort: "createdAt,desc",
  })

  const [page, setPage] = useState(0)

  const [revision, setRevision] = useState(0)

  const [busy, setBusy] = useState<number[]>([])

  const [error, setError] = useState<unknown>()

  const catalog = useResource<Category[]>("/categories", 0, false)

  const params = new URLSearchParams({
    page: String(page),

    size: "12",

    sort: filters.sort,
  })

  if (!favorites)
    Object.entries(filters).forEach(([key, value]) => {
      if (value) params.set(key, value)
    })

  const result = useResource<Page<RecipeSummary>>(
    `${favorites ? "/me/favorites" : "/recipes"}?${params}`,

    revision,
  )

  function filter(key: keyof typeof filters, value: string) {
    setFilters((old) => ({ ...old, [key]: value }))

    setPage(0)
  }

  async function toggle(recipe: RecipeSummary) {
    if (busy.includes(recipe.id)) return

    setBusy((old) => [...old, recipe.id])

    setError(undefined)

    try {
      await api.request<void>(`/me/favorites/${recipe.id}`, {
        method: recipe.isFavorite ? "DELETE" : "PUT",
      })

      // Removing the last favorite on a page must leave a reachable page.

      if (favorites && result.data?.content.length === 1 && page > 0)
        setPage(page - 1)

      setRevision((value) => value + 1)
    } catch (failure) {
      setError(failure)
    } finally {
      setBusy((old) => old.filter((id) => id !== recipe.id))
    }
  }

  return (
    <section>
      {home && (
        <div className="welcome">
          <span className="eyebrow">KUVAMO SA LJUBAVLJU</span>
          <h1>Vaši recepti, sačuvani za svaki dan.</h1>
          <p>Pronađite omiljeni ukus ili dodajte nešto novo u svoju zbirku.</p>
        </div>
      )}
      <h1>
        {favorites
          ? "Omiljeni recepti"
          : home
            ? "Najnoviji recepti"
            : "Svi recepti"}
      </h1>
      <form
        className="panel filters"
        onSubmit={(event) => {
          event.preventDefault()

          const data = new FormData(event.currentTarget)

          filter("q", String(data.get("q") || "").trim())
        }}
      >
        {!favorites && (
          <>
            <div className="search-row">
              <label>
                Pretraga
                <input
                  name="q"
                  placeholder="Naziv, sastojak, kategorija…"
                  maxLength={100}
                />
              </label>
              <button type="submit" className="primary">
                <Icon name="search" size={18} />
                Pretraži
              </button>
            </div>
            <div className="form-grid">
              <label>
                Kategorija
                <select
                  value={filters.category}
                  onChange={(e) => filter("category", e.target.value)}
                >
                  <option value="">Sve kategorije</option>
                  {catalog.data?.map((c) => (
                    <option key={c.id} value={c.slug}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Težina
                <select
                  value={filters.difficulty}
                  onChange={(e) => filter("difficulty", e.target.value)}
                >
                  <option value="">Sve težine</option>
                  <option value="EASY">Lako</option>
                  <option value="MEDIUM">Srednje</option>
                  <option value="HARD">Teško</option>
                </select>
              </label>
              <label>
                Od minuta
                <input
                  type="number"
                  min={1}
                  max={10080}
                  value={filters.minPrepTime}
                  onChange={(e) => filter("minPrepTime", e.target.value)}
                />
              </label>
              <label>
                Do minuta
                <input
                  type="number"
                  min={1}
                  max={10080}
                  value={filters.maxPrepTime}
                  onChange={(e) => filter("maxPrepTime", e.target.value)}
                />
              </label>
            </div>
            {catalog.error !== undefined && (
              <Feedback error={catalog.error} retry={catalog.reload} />
            )}
          </>
        )}
        <label>
          Redosled
          <select
            value={filters.sort}
            onChange={(e) => filter("sort", e.target.value)}
          >
            <option value="createdAt,desc">Najnoviji prvo</option>
            <option value="createdAt,asc">Najstariji prvo</option>
            <option value="updatedAt,desc">Nedavno izmenjeni</option>
            <option value="updatedAt,asc">Najranije izmenjeni</option>
            <option value="title,asc">Naziv A–Z</option>
            <option value="title,desc">Naziv Z–A</option>
            <option value="prepTime,asc">Najbrža priprema</option>
            <option value="prepTime,desc">Najduža priprema</option>
          </select>
        </label>
      </form>
      {error !== undefined && <Feedback error={error} />}
      {result.loading && !result.data && (
        <p role="status">Učitavanje recepata…</p>
      )}
      {result.error !== undefined && (
        <Feedback error={result.error} retry={result.reload} />
      )}
      {result.data && (
        <>
          <p className="muted" role="status">
            Ukupno recepata: {result.data.totalElements}
          </p>
          {result.data.content.length === 0 ? (
            <div className="panel empty">
              <Icon name="leaf" size={50} />
              <h2>
                {favorites
                  ? "Još nema omiljenih"
                  : "Nema recepata za ovaj izbor"}
              </h2>
              <p>
                {favorites
                  ? "Dodajte recept u omiljene pritiskom na srce."
                  : "Dodajte recept ili promenite pretragu i filtere."}
              </p>
            </div>
          ) : (
            <div className="recipe-grid">
              {result.data.content.map((recipe) => (
                <RecipeCard
                  key={recipe.id}
                  recipe={recipe}
                  onOpen={() => onOpen(recipe.id)}
                  onFavorite={() => void toggle(recipe)}
                  busy={busy.includes(recipe.id)}
                />
              ))}
            </div>
          )}
          <div className="pagination">
            <button disabled={page === 0} onClick={() => setPage(page - 1)}>
              <Icon name="arrowLeft" size={18} />
              Prethodna
            </button>
            <span>
              Strana {page + 1} od {Math.max(1, result.data.totalPages)}
            </span>
            <button
              disabled={result.data.last}
              onClick={() => setPage(page + 1)}
            >
              Sledeća
              <Icon name="arrowRight" size={18} />
            </button>
          </div>
        </>
      )}
    </section>
  )
}
