import { useEffect, useState } from "react"
import { api } from "../api/client"
import Feedback from "./Feedback"

type Category = {
  id: number
  name: string
  slug: string
  active: boolean
  displayOrder: number
}
type Ingredient = { id: number; name: string }

export default function AdminCatalog() {
  const [categories, setCategories] = useState<Category[]>([])
  const [ingredients, setIngredients] = useState<Ingredient[]>([])
  const [name, setName] = useState("")
  const [ingredientName, setIngredientName] = useState("")
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<unknown>()
  const [notice, setNotice] = useState("")

  async function load() {
    setLoading(true)
    setError(undefined)
    try {
      const [cats, items] = await Promise.all([
        api.request<Category[]>("/admin/catalog/categories"),
        api.request<Ingredient[]>("/admin/catalog/ingredients"),
      ])
      setCategories(
        cats.sort(
          (a, b) =>
            a.displayOrder - b.displayOrder || a.name.localeCompare(b.name),
        ),
      )
      setIngredients(items.sort((a, b) => a.name.localeCompare(b.name)))
    } catch (cause) {
      setError(cause)
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => {
    void load()
  }, [])

  async function change(path: string, method: string, body?: object) {
    if (busy) return false
    setBusy(true)
    setError(undefined)
    setNotice("")
    try {
      await api.request(path, {
        method,
        ...(body ? { body: JSON.stringify(body) } : {}),
      })
      setNotice("Katalog je ažuriran.")
      await load()
      return true
    } catch (cause) {
      setError(cause)
      return false
    } finally {
      setBusy(false)
    }
  }

  return (
    <section>
      <h2>Katalog</h2>
      <p className="muted">
        Korišćene stavke se ne mogu obrisati. Neaktivne kategorije ostaju
        vidljive na postojećim receptima.
      </p>
      {loading && <p role="status">Učitavanje kataloga…</p>}
      {notice && <p role="status">{notice}</p>}
      {error !== undefined && (
        <Feedback error={error} retry={() => void load()} />
      )}
      <div className="panel">
        <h3>Kategorije</h3>
        <form
          className="search-row"
          onSubmit={(event) => {
            event.preventDefault()
            void change("/admin/catalog/categories", "POST", { name }).then(
              (saved) => {
                if (saved) setName("")
              },
            )
          }}
        >
          <label>
            Nova kategorija
            <input
              required
              maxLength={100}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <button disabled={busy}>Dodaj</button>
        </form>
        {categories.length === 0 && !loading && <p>Nema kategorija.</p>}
        <div className="admin-users">
          {categories.map((item) => (
            <article className="admin-user" key={item.id}>
              <div>
                <strong>{item.name}</strong>
                <span>{item.active ? "Aktivna" : "Neaktivna"}</span>
              </div>
              <div className="admin-user-actions">
                <button
                  disabled={busy}
                  onClick={() => {
                    const value = window.prompt(
                      "Novi naziv kategorije",
                      item.name,
                    )
                    if (value?.trim())
                      void change(
                        `/admin/catalog/categories/${item.id}`,
                        "PUT",
                        { name: value, displayOrder: item.displayOrder },
                      )
                  }}
                >
                  Izmeni
                </button>
                <button
                  disabled={busy}
                  onClick={() =>
                    void change(
                      `/admin/catalog/categories/${item.id}/status`,
                      "PUT",
                      { active: !item.active },
                    )
                  }
                >
                  {item.active ? "Deaktiviraj" : "Aktiviraj"}
                </button>
                <button
                  disabled={busy}
                  onClick={() => {
                    if (window.confirm(`Obrisati kategoriju ${item.name}?`))
                      void change(
                        `/admin/catalog/categories/${item.id}`,
                        "DELETE",
                      )
                  }}
                >
                  Obriši
                </button>
              </div>
            </article>
          ))}
        </div>
      </div>
      <div className="panel">
        <h3>Sastojci</h3>
        <form
          className="search-row"
          onSubmit={(event) => {
            event.preventDefault()
            void change("/admin/catalog/ingredients", "POST", {
              name: ingredientName,
            }).then((saved) => {
              if (saved) setIngredientName("")
            })
          }}
        >
          <label>
            Novi sastojak
            <input
              required
              maxLength={100}
              value={ingredientName}
              onChange={(event) => setIngredientName(event.target.value)}
            />
          </label>
          <button disabled={busy}>Dodaj</button>
        </form>
        {ingredients.length === 0 && !loading && <p>Nema sastojaka.</p>}
        <div className="admin-users">
          {ingredients.map((item) => (
            <article className="admin-user" key={item.id}>
              <strong>{item.name}</strong>
              <div className="admin-user-actions">
                <button
                  disabled={busy}
                  onClick={() => {
                    const value = window.prompt(
                      "Novi naziv sastojka",
                      item.name,
                    )
                    if (value?.trim())
                      void change(
                        `/admin/catalog/ingredients/${item.id}`,
                        "PUT",
                        { name: value },
                      )
                  }}
                >
                  Izmeni
                </button>
                <button
                  disabled={busy}
                  onClick={() => {
                    if (window.confirm(`Obrisati sastojak ${item.name}?`))
                      void change(
                        `/admin/catalog/ingredients/${item.id}`,
                        "DELETE",
                      )
                  }}
                >
                  Obriši
                </button>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
