import { useQuery } from "convex/react"
import { useDeferredValue, useState } from "react"

import { api } from "../../convex/_generated/api"
import Icon from "../components/Icon"
import RecipeCard from "../components/RecipeCard"

const PAGE = 24

export default function FamilyRecipes({
  onOpen,
}: {
  onOpen: (id: string) => void
}) {
  const [text, setText] = useState("")

  const [category, setCategory] = useState("")

  const [limit, setLimit] = useState(PAGE)

  // Results update live while typing; the deferred value keeps typing responsive.
  const q = useDeferredValue(text.trim())

  const categories = useQuery(api.categories.list)

  const result = useQuery(api.recipes.list, {
    q: q || undefined,
    categorySlug: category || undefined,
    limit,
  })

  return (
    <section>
      <div className="welcome">
        <span className="eyebrow">KUVAMO SA LJUBAVLJU</span>
        <h1>Vaši recepti, sačuvani za svaki dan.</h1>
        <p>Pronađite omiljeni ukus porodične kuhinje.</p>
      </div>
      <form
        className="panel filters"
        role="search"
        onSubmit={(event) => event.preventDefault()}
      >
        <div className="form-grid">
          <label>
            Pretraga
            <input
              value={text}
              onChange={(event) => {
                setText(event.target.value)
                setLimit(PAGE)
              }}
              placeholder="Naziv, sastojak, kategorija…"
              maxLength={100}
            />
          </label>
          <label>
            Kategorija
            <select
              value={category}
              onChange={(event) => {
                setCategory(event.target.value)
                setLimit(PAGE)
              }}
            >
              <option value="">Sve kategorije</option>
              {categories?.map((item) => (
                <option key={item.id} value={item.slug}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
        </div>
      </form>
      {result === undefined ? (
        <p role="status">Učitavanje recepata…</p>
      ) : result.items.length === 0 ? (
        <div className="panel empty">
          <Icon name="leaf" size={50} />
          <h2>Nema recepata za ovaj izbor</h2>
          <p>Promenite pretragu ili kategoriju.</p>
        </div>
      ) : (
        <>
          <div className="recipe-grid">
            {result.items.map((recipe) => (
              <RecipeCard
                key={recipe.id}
                recipe={recipe}
                onOpen={() => onOpen(recipe.id)}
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
