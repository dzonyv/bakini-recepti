import { useMutation, useQuery } from "convex/react"
import { useState, type FormEvent } from "react"

import { api } from "../../convex/_generated/api"
import type { Id } from "../../convex/_generated/dataModel"
import { convexErrorMessage } from "../lib/errors"
import { formatQuantity } from "./RecipeDetail"
import Icon from "./Icon"

/** The member's own shopping list: lines from recipes and the menu, plus lines typed by hand. */
export default function ShoppingList() {
  const items = useQuery(api.shopping.list)

  const add = useMutation(api.shopping.add)

  const setChecked = useMutation(api.shopping.setChecked)

  const remove = useMutation(api.shopping.remove)

  const clearChecked = useMutation(api.shopping.clearChecked)

  const [name, setName] = useState("")

  const [error, setError] = useState("")

  const [adding, setAdding] = useState(false)

  async function run(action: () => Promise<unknown>) {
    setError("")
    try {
      await action()
    } catch (failure) {
      setError(convexErrorMessage(failure))
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    const text = name.trim()
    if (!text || adding) return
    setAdding(true)
    void run(async () => {
      await add({ name: text })
      // The field stays open while adding; keep whatever was typed after sending.
      setName((current) => (current.trim() === text ? "" : current))
    }).finally(() => setAdding(false))
  }

  const bought = items?.filter((item) => item.checked).length ?? 0

  return (
    <section className="shopping-page" aria-labelledby="shopping-title">
      <h2 id="shopping-title" className="sr-only">
        Spisak za kupovinu
      </h2>
      <form className="shopping-add" onSubmit={submit}>
        <label>
          <span className="sr-only">Nova stavka</span>
          <input
            value={name}
            maxLength={100}
            placeholder="Dodajte, npr. hleb ili 2 l mleka"
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <button type="submit" className="primary" aria-label="Dodaj na spisak" disabled={adding}>
          <Icon name="plus" size={24} />
        </button>
      </form>
      {error && (
        <p role="alert" className="notice error">
          {error}
        </p>
      )}
      {items === undefined ? (
        <p role="status">Učitavanje spiska…</p>
      ) : items.length === 0 ? (
        <div className="panel empty">
          <Icon name="check" size={44} />
          <h3>Spisak je prazan</h3>
          <p>Na receptu izaberite „Na spisak”, iz jelovnika dodajte celu nedelju ili upišite stavku ovde.</p>
        </div>
      ) : (
        <>
          <ul className="shopping-items">
            {items.map((item) => (
              <li key={item.id} className={item.checked ? "is-ticked" : undefined}>
                <label>
                  <input
                    type="checkbox"
                    checked={item.checked}
                    onChange={() =>
                      void run(() => setChecked({ id: item.id as Id<"shoppingItems">, checked: !item.checked }))
                    }
                  />
                  <span className="shopping-text">
                    <span>
                      {(item.quantity !== null || item.unit) && (
                        <strong>
                          {[item.quantity !== null ? formatQuantity(item.quantity) : "", item.unit ?? ""]
                            .filter(Boolean)
                            .join(" ")}{" "}
                        </strong>
                      )}
                      {item.name}
                    </span>
                    {item.recipes.length > 0 && <span className="muted">za: {item.recipes.join(", ")}</span>}
                  </span>
                </label>
                <button
                  type="button"
                  className="icon-button"
                  aria-label={`Ukloni ${item.name}`}
                  onClick={() => void run(() => remove({ id: item.id as Id<"shoppingItems"> }))}
                >
                  <Icon name="trash" size={20} />
                </button>
              </li>
            ))}
          </ul>
          {bought > 0 && (
            <button type="button" className="clear-bought" onClick={() => void run(() => clearChecked({}))}>
              Obriši kupljeno ({bought})
            </button>
          )}
        </>
      )}
    </section>
  )
}
