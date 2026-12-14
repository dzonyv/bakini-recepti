import { useQuery } from "convex/react"
import { useDeferredValue } from "react"

import { api } from "../../../convex/_generated/api"
import { formatMinutes } from "../../lib/durations"
import { useRemembered } from "../../lib/screenMemory"
import usePages from "../../lib/usePages"
import Icon from "../Icon"
import IncompleteNotice from "../IncompleteNotice"
import RecipeImage from "../RecipeImage"
import VoiceInputButton from "../VoiceInputButton"

// The server ended a page early on very long recipes before finding anything yet.
const SEARCHED_PART = "Pregledan je deo recepata, a ovde još nema pogodaka. „Prikaži još recepata” traži dalje."

const PAGE = 20

export type SimpleListMode = { kind: "favorites" } | { kind: "category"; slug: string } | { kind: "search" }

/** Simple mode's recipe lists: favorites, one category or a search, as one column of large rows. */
export default function SimpleRecipeList({
  mode,
  onOpen,
  onCookbook,
}: {
  mode: SimpleListMode

  onOpen: (id: string) => void

  /** Favorites only: opens the printable booklet of the favorites. */
  onCookbook?: () => void
}) {
  // Coming back from a recipe keeps the search and the pages shown, for each list on its own.
  const screen = mode.kind === "category" ? `simple:category:${mode.slug}` : `simple:${mode.kind}`

  const [text, setText] = useRemembered(`${screen}:text`, "")

  const [pages, setPages] = useRemembered(`${screen}:pages`, 1)

  const q = useDeferredValue(text.trim())

  const categories = useQuery(api.categories.list, mode.kind === "category" ? {} : "skip")

  const searching = mode.kind === "search"

  const result = usePages(
    api.recipes.list,
    {
      q: q || undefined,
      categorySlug: mode.kind === "category" ? mode.slug : undefined,
      favoritesOnly: mode.kind === "favorites" || undefined,
    },
    PAGE,
    pages,
    (recipe) => recipe.id,
  )

  const title =
    mode.kind === "favorites"
      ? "Moji omiljeni"
      : mode.kind === "search"
        ? "Nađi recept"
        : (categories?.find((category) => category.slug === mode.slug)?.name ?? "Recepti")

  // A search shows results only after something is typed or spoken.
  const shown = searching && !q ? undefined : result

  return (
    <section>
      <h1>{title}</h1>
      {searching && (
        <form className="simple-search" role="search" onSubmit={(event) => event.preventDefault()}>
          <label>
            Naziv jela ili sastojak
            <input
              type="search"
              value={text}
              maxLength={100}
              placeholder="npr. pasulj"
              onChange={(event) => {
                setText(event.target.value)
                setPages(1)
              }}
            />
          </label>
          <VoiceInputButton
            target="naziv jela"
            onTranscript={(spoken) => {
              setText(spoken.trim().slice(0, 100))
              setPages(1)
            }}
          />
        </form>
      )}
      {shown?.incomplete && <IncompleteNotice />}
      {searching && !q ? (
        <p className="simple-lead">Upišite ili izgovorite šta tražite, na primer „sarma” ili „krompir”.</p>
      ) : shown === undefined ? (
        <p role="status">Učitavanje recepata…</p>
      ) : shown.items.length === 0 && !shown.hasMore ? (
        <div className="panel empty">
          <Icon name="leaf" size={50} />
          <h2>
            {mode.kind === "favorites"
              ? "Još nema omiljenih"
              : mode.kind === "search"
                ? "Nema takvog recepta"
                : "Ovde još nema recepata"}
          </h2>
          <p>
            {mode.kind === "favorites"
              ? "Otvorite recept i dodirnite srce, pa će se pojaviti ovde."
              : mode.kind === "search"
                ? "Pokušajte drugom rečju."
                : "Recepti ove vrste pojaviće se ovde."}
          </p>
        </div>
      ) : (
        <>
          {shown.items.length === 0 && <p className="simple-lead">{SEARCHED_PART}</p>}
          <ul className="simple-recipes">
            {shown.items.map((recipe) => (
              <li key={recipe.id}>
                <button type="button" className="simple-recipe" onClick={() => onOpen(recipe.id)}>
                  <RecipeImage imageUrl={recipe.imageUrl} alt="" className="simple-thumb" decorative />
                  <span>
                    <strong>{recipe.title}</strong>
                    {recipe.origin && <span className="simple-origin">Od: {recipe.origin}</span>}
                    <span className="muted">
                      <Icon name="clock" size={18} /> {formatMinutes(recipe.prepTimeMinutes)}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {shown.hasMore && (
            <div className="pagination">
              <button type="button" className="simple-more" onClick={() => setPages((value) => value + 1)}>
                Prikaži još recepata
              </button>
            </div>
          )}
          {mode.kind === "favorites" && onCookbook && (
            <button type="button" className="simple-choice simple-print" onClick={onCookbook}>
              <Icon name="printer" size={32} />
              Odštampaj omiljene kao knjižicu
            </button>
          )}
        </>
      )}
    </section>
  )
}
