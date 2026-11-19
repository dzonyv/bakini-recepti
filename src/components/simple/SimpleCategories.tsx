import { useQuery } from "convex/react"

import { api } from "../../../convex/_generated/api"

/** Simple mode's "Svi recepti": one large button per category. */
export default function SimpleCategories({ onPick }: { onPick: (slug: string) => void }) {
  const categories = useQuery(api.categories.list)

  return (
    <section>
      <h1>Svi recepti</h1>
      <p className="simple-lead">Izaberite vrstu jela.</p>
      {categories === undefined ? (
        <p role="status">Učitavanje…</p>
      ) : (
        <div className="simple-tiles">
          {categories.map((category) => (
            <button key={category.id} type="button" className="simple-tile" onClick={() => onPick(category.slug)}>
              {category.name}
            </button>
          ))}
        </div>
      )}
    </section>
  )
}
