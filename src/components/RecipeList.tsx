import { useConvex, useMutation, useQuery } from "convex/react"
import { useCallback, useDeferredValue, useState } from "react"

import { api } from "../../convex/_generated/api"
import type { Id } from "../../convex/_generated/dataModel"
import { convexErrorMessage } from "../lib/errors"
import { visitBaseline } from "../lib/lastVisit"
import { useRemembered } from "../lib/screenMemory"
import usePages from "../lib/usePages"
import FilterSheet, { activeFilterCount, NO_FILTERS, type Filters } from "./FilterSheet"
import Icon from "./Icon"
import IncompleteNotice from "./IncompleteNotice"
import { RecipeGridSkeleton } from "./LoadingSkeleton"
import RecipeCard from "./RecipeCard"
import Tip from "./Tip"

const PAGE = 24

// The server ended a page early on very long recipes before finding anything yet.
const SEARCHED_PART = "Pregledan je deo recepata, a ovde još nema pogodaka. „Učitaj još” traži dalje."

/** "Dobro jutro" before noon, "Dobar dan" until six, then "Dobro veče". */
export function greeting(hour = new Date().getHours()) {
  if (hour < 12) return "Dobro jutro"
  return hour < 18 ? "Dobar dan" : "Dobro veče"
}

export default function RecipeList({
  onOpen,
  favoritesOnly = false,
  name,
  onCookbook,
}: {
  onOpen: (id: string) => void

  /** Opens "Porodični kuvar", the printable booklet of chosen recipes. */
  onCookbook?: () => void

  favoritesOnly?: boolean

  /** The member's name for the greeting on the main list. */
  name?: string
}) {
  // Coming back from a recipe keeps the search, category, filters and loaded pages.
  const screen = favoritesOnly ? "favorites" : "list"

  const [text, setText] = useRemembered(`${screen}:text`, "")

  const [category, setCategory] = useRemembered(`${screen}:category`, "")

  const [filters, setFilters] = useRemembered<Filters>(`${screen}:filters`, NO_FILTERS)

  const [filtersOpen, setFiltersOpen] = useState(false)

  const [pages, setPages] = useRemembered(`${screen}:pages`, 1)

  const [busy, setBusy] = useState<string[]>([])

  const [error, setError] = useState("")

  const [picking, setPicking] = useState(false)

  // Read once per mount; the baseline itself stays fixed for the whole tab.
  const [since] = useState(visitBaseline)

  const convex = useConvex()

  // Results update live while typing; the deferred value keeps typing responsive.
  const q = useDeferredValue(text.trim())

  const categories = useQuery(api.categories.list)

  const setFavorite = useMutation(api.favorites.set)

  const result = usePages(
    api.recipes.list,
    {
      q: q || undefined,
      categorySlug: category || undefined,
      difficulty: filters.difficulty || undefined,
      maxPrepTime: filters.maxPrepTime || undefined,
      favoritesOnly: favoritesOnly || undefined,
      sort: filters.sort,
    },
    PAGE,
    pages,
    (recipe) => recipe.id,
  )

  const activeFilters = activeFilterCount(filters)

  const closeFilters = useCallback(() => setFiltersOpen(false), [])

  async function surprise() {
    setPicking(true)

    setError("")

    try {
      const id = await convex.query(api.recipes.random, { seed: Math.random() })
      if (id) onOpen(id)
      else setError("Još nema recepata. Dodajte prvi!")
    } catch (failure) {
      setError(convexErrorMessage(failure))
    } finally {
      setPicking(false)
    }
  }

  async function toggle(id: Id<"recipes">, favorite: boolean) {
    setBusy((old) => [...old, id])

    setError("")

    try {
      await setFavorite({ recipeId: id, favorite })
    } catch (failure) {
      setError(convexErrorMessage(failure))
    } finally {
      setBusy((old) => old.filter((item) => item !== id))
    }
  }

  return (
    <section>
      {favoritesOnly ? (
        <div className="list-greeting">
          <h1>Omiljeni recepti</h1>
          {onCookbook && (
            <button type="button" className="surprise" onClick={onCookbook}>
              <Icon name="printer" size={22} />
              Napravi kuvar
            </button>
          )}
        </div>
      ) : (
        // Phones greet by name (their header has no greeting); wider screens greet in the header.
        <div className="list-greeting">
          <div>
            <span className="mobile-only">{greeting()},</span>
            <h1>
              <span className="mobile-only">{name ?? "dobrodošli"}</span>
              <span className="desktop-only">Šta kuvamo danas?</span>
            </h1>
          </div>
          <div className="list-greeting-actions">
            {onCookbook && (
              <button type="button" className="surprise" onClick={onCookbook}>
                <Icon name="printer" size={22} />
                Napravi kuvar
              </button>
            )}
            <button type="button" className="surprise" disabled={picking} onClick={() => void surprise()}>
              <Icon name="dice" size={22} />
              Iznenadi me
            </button>
          </div>
        </div>
      )}
      {!favoritesOnly && (
        <Tip id="help">
          uputstvo za sve u aplikaciji je pod „Nalog” (na računaru krug sa inicijalima gore desno) → „Pomoć i uputstvo”.
        </Tip>
      )}
      <form className="list-search" role="search" onSubmit={(event) => event.preventDefault()}>
        <label className="search-field">
          <Icon name="search" size={24} />
          <span className="sr-only">Pretraga</span>
          <input
            type="search"
            value={text}
            onChange={(event) => {
              setText(event.target.value)
              setPages(1)
            }}
            placeholder="Recept ili sastojak…"
            maxLength={100}
          />
        </label>
      </form>
      <div className="chip-row" aria-label="Kategorije i filteri">
        <button
          type="button"
          className="chip chip-filters"
          aria-haspopup="dialog"
          aria-label={activeFilters ? `Filteri, uključeno: ${activeFilters}` : "Filteri"}
          onClick={() => setFiltersOpen(true)}
        >
          <Icon name="filter" size={20} />
          Filteri
          {activeFilters > 0 && (
            <span className="nav-badge" aria-hidden="true">
              {activeFilters}
            </span>
          )}
        </button>
        <button
          type="button"
          className="chip"
          aria-pressed={category === ""}
          onClick={() => {
            setCategory("")
            setPages(1)
          }}
        >
          Sve
        </button>
        {categories?.map((item) => (
          <button
            key={item.id}
            type="button"
            className="chip"
            aria-pressed={category === item.slug}
            onClick={() => {
              setCategory(item.slug)
              setPages(1)
            }}
          >
            {item.name}
          </button>
        ))}
      </div>
      {filtersOpen && (
        <FilterSheet
          initial={filters}
          onClose={closeFilters}
          onApply={(next) => {
            setFilters(next)
            setPages(1)
            setFiltersOpen(false)
          }}
        />
      )}
      {error && (
        <p role="alert" className="notice error">
          {error}
        </p>
      )}
      {result?.incomplete && <IncompleteNotice />}
      {result === undefined ? (
        <RecipeGridSkeleton />
      ) : result.items.length === 0 && !result.hasMore ? (
        <div className="panel empty">
          <Icon name="leaf" size={50} />
          <h2>{favoritesOnly ? "Još nema omiljenih" : "Nema recepata za ovaj izbor"}</h2>
          <p>
            {favoritesOnly
              ? "Dodajte recept u omiljene pritiskom na srce."
              : "Promenite pretragu, kategoriju ili filtere."}
          </p>
        </div>
      ) : (
        <>
          {result.items.length === 0 && <p className="muted">{SEARCHED_PART}</p>}
          <div className="recipe-grid">
            {result.items.map((recipe) => (
              <RecipeCard
                key={recipe.id}
                recipe={recipe}
                onOpen={() => onOpen(recipe.id)}
                onFavorite={() => void toggle(recipe.id, !recipe.isFavorite)}
                busy={busy.includes(recipe.id)}
                isNew={since !== null && !recipe.isMine && recipe.createdAt > since}
              />
            ))}
          </div>
          {result.hasMore && (
            <div className="pagination">
              <button type="button" onClick={() => setPages((value) => value + 1)}>
                Učitaj još
              </button>
            </div>
          )}
        </>
      )}
    </section>
  )
}
