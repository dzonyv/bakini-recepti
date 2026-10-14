import { useMutation, useQuery } from "convex/react"
import { useDeferredValue, useState } from "react"

import { api } from "../../convex/_generated/api"
import type { Id } from "../../convex/_generated/dataModel"
import { convexErrorMessage } from "../lib/errors"
import Icon from "./Icon"
import { RecipeGridSkeleton } from "./LoadingSkeleton"
import RecipeCard from "./RecipeCard"

const PAGE = 24

const MAX_PREP_TIME = 10080

type Sort = "newest" | "oldest" | "quickest" | "slowest" | "title"

type Difficulty = "EASY" | "MEDIUM" | "HARD"

/** A whole number of minutes in range, or undefined for an empty or invalid field. */
function minutes(value: string): number | undefined {
  const number = Number(value)
  return value.trim() && Number.isInteger(number) && number >= 1 && number <= MAX_PREP_TIME
    ? number
    : undefined
}

export default function RecipeList({
  onOpen,
  favoritesOnly = false,
}: {
  onOpen: (id: string) => void

  favoritesOnly?: boolean
}) {
  const [text, setText] = useState("")

  const [category, setCategory] = useState("")

  const [difficulty, setDifficulty] = useState<Difficulty | "">("")

  const [minPrep, setMinPrep] = useState("")

  const [maxPrep, setMaxPrep] = useState("")

  const [sort, setSort] = useState<Sort>("newest")

  const [limit, setLimit] = useState(PAGE)

  const [busy, setBusy] = useState<string[]>([])

  const [error, setError] = useState("")

  // Results update live while typing; the deferred value keeps typing responsive.
  const q = useDeferredValue(text.trim())

  const min = minutes(minPrep)

  const max = minutes(maxPrep)

  const reversedRange = min !== undefined && max !== undefined && min > max

  const categories = useQuery(api.categories.list)

  const setFavorite = useMutation(api.favorites.set)

  const result = useQuery(api.recipes.list, {
    q: q || undefined,
    categorySlug: category || undefined,
    difficulty: difficulty || undefined,
    minPrepTime: reversedRange ? undefined : min,
    maxPrepTime: reversedRange ? undefined : max,
    favoritesOnly: favoritesOnly || undefined,
    sort,
    limit,
  })

  // Any filter change starts again from the first page.
  function filter<T>(setter: (value: T) => void) {
    return (value: T) => {
      setter(value)
      setLimit(PAGE)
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
        <h1>Omiljeni recepti</h1>
      ) : (
        <div className="welcome">
          <span className="eyebrow">KUVAMO SA LJUBAVLJU</span>
          <h1>Vaši recepti, sačuvani za svaki dan.</h1>
          <p>Pronađite omiljeni ukus porodične kuhinje.</p>
        </div>
      )}
      <form
        className="panel filters"
        role="search"
        onSubmit={(event) => event.preventDefault()}
      >
        <label>
          Pretraga
          <input
            value={text}
            onChange={(event) => filter(setText)(event.target.value)}
            placeholder="Naziv, sastojak, kategorija…"
            maxLength={100}
          />
        </label>
        <div className="form-grid">
          <label>
            Kategorija
            <select
              value={category}
              onChange={(event) => filter(setCategory)(event.target.value)}
            >
              <option value="">Sve kategorije</option>
              {categories?.map((item) => (
                <option key={item.id} value={item.slug}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Težina
            <select
              value={difficulty}
              onChange={(event) =>
                filter(setDifficulty)(event.target.value as Difficulty | "")
              }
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
              inputMode="numeric"
              min={1}
              max={MAX_PREP_TIME}
              value={minPrep}
              onChange={(event) => filter(setMinPrep)(event.target.value)}
            />
          </label>
          <label>
            Do minuta
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={MAX_PREP_TIME}
              value={maxPrep}
              onChange={(event) => filter(setMaxPrep)(event.target.value)}
            />
          </label>
          <label>
            Redosled
            <select
              value={sort}
              onChange={(event) => filter(setSort)(event.target.value as Sort)}
            >
              <option value="newest">Najnoviji prvo</option>
              <option value="oldest">Najstariji prvo</option>
              <option value="quickest">Najbrža priprema</option>
              <option value="slowest">Najduža priprema</option>
              <option value="title">Naziv A–Ž</option>
            </select>
          </label>
        </div>
        {reversedRange && (
          <p role="status" className="muted">
            „Od minuta” je veće od „Do minuta”, pa se vreme ne filtrira.
          </p>
        )}
      </form>
      {error && (
        <p role="alert" className="notice error">
          {error}
        </p>
      )}
      {result === undefined ? (
        <RecipeGridSkeleton />
      ) : result.items.length === 0 ? (
        <div className="panel empty">
          <Icon name="leaf" size={50} />
          <h2>
            {favoritesOnly ? "Još nema omiljenih" : "Nema recepata za ovaj izbor"}
          </h2>
          <p>
            {favoritesOnly
              ? "Dodajte recept u omiljene pritiskom na srce."
              : "Promenite pretragu ili filtere."}
          </p>
        </div>
      ) : (
        <>
          <div className="recipe-grid">
            {result.items.map((recipe) => (
              <RecipeCard
                key={recipe.id}
                recipe={recipe}
                onOpen={() => onOpen(recipe.id)}
                onFavorite={() => void toggle(recipe.id, !recipe.isFavorite)}
                busy={busy.includes(recipe.id)}
              />
            ))}
          </div>
          {result.hasMore && (
            <div className="pagination">
              <button
                type="button"
                onClick={() => setLimit((value) => value + PAGE)}
              >
                Učitaj još
              </button>
            </div>
          )}
        </>
      )}
    </section>
  )
}
