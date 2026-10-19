import { useMutation, useQuery } from "convex/react"
import { useState, type FormEvent } from "react"

import { api } from "../../convex/_generated/api"
import type { Id } from "../../convex/_generated/dataModel"
import { normalize } from "../../convex/lib/normalize"
import { convexErrorMessage } from "../lib/errors"
import Icon from "./Icon"
import { useConfirm } from "./ConfirmDialog"

type Category = {
  id: Id<"categories">

  name: string

  active: boolean

  displayOrder: number
}

function useAction() {
  const [busy, setBusy] = useState(false)

  const [error, setError] = useState("")

  async function run(action: () => Promise<unknown>) {
    setBusy(true)

    setError("")

    try {
      await action()

      return true
    } catch (failure) {
      setError(convexErrorMessage(failure))

      return false
    } finally {
      setBusy(false)
    }
  }

  return { busy, error, run }
}

function CategoryRow({ category }: { category: Category }) {
  const update = useMutation(api.catalogAdmin.updateCategory)

  const remove = useMutation(api.catalogAdmin.deleteCategory)

  const confirm = useConfirm()

  const [name, setName] = useState(category.name)

  const [order, setOrder] = useState(String(category.displayOrder))

  const { busy, error, run } = useAction()

  const [editing, setEditing] = useState(false)

  const save = (active = category.active) =>
    run(() => update({ id: category.id, name, displayOrder: Number(order), active }))

  if (!editing)
    return (
      <li className={category.active ? "catalog-row" : "catalog-row is-off"}>
        <span>
          {category.name}
          {!category.active && <span className="muted"> · isključena</span>}
        </span>
        <button
          type="button"
          className="round-button"
          aria-label={`Izmeni ${category.name}`}
          onClick={() => setEditing(true)}
        >
          <Icon name="pencil" size={20} />
        </button>
      </li>
    )

  return (
    <li className="admin-catalog-row">
      <label>
        Naziv kategorije {category.name}
        <input value={name} maxLength={100} onChange={(event) => setName(event.target.value)} />
      </label>
      <label>
        Redosled za {category.name}
        <input
          type="number"
          inputMode="numeric"
          min={0}
          value={order}
          onChange={(event) => setOrder(event.target.value)}
        />
      </label>
      <div className="actions">
        <button type="button" disabled={busy} onClick={() => void save()}>
          Sačuvaj {category.name}
        </button>
        <button type="button" disabled={busy} onClick={() => void save(!category.active)}>
          {category.active ? `Isključi ${category.name}` : `Uključi ${category.name}`}
        </button>
        <button
          type="button"
          className="danger"
          disabled={busy}
          onClick={async () => {
            if (
              await confirm({
                title: `Obrisati kategoriju „${category.name}“?`,
                confirmLabel: "Da, obriši",
                danger: true,
              })
            )
              void run(() => remove({ id: category.id }))
          }}
        >
          Obriši {category.name}
        </button>
        <button type="button" onClick={() => setEditing(false)}>
          Zatvori
        </button>
      </div>
      {!category.active && <p className="muted">Isključena: ne nudi se pri unosu i ne vidi se u filterima.</p>}
      {error && (
        <p role="alert" className="notice error">
          {error}
        </p>
      )}
    </li>
  )
}

function Categories() {
  const categories = useQuery(api.catalogAdmin.categories)

  const create = useMutation(api.catalogAdmin.createCategory)

  const [name, setName] = useState("")

  const { busy, error, run } = useAction()

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (name.trim() && (await run(() => create({ name })))) setName("")
  }

  return (
    <section className="panel" aria-labelledby="admin-categories-title">
      <h2 id="admin-categories-title" className="sr-only">
        Kategorije
      </h2>
      <form className="search-row" onSubmit={submit}>
        <label>
          Nova kategorija
          <input value={name} maxLength={100} onChange={(event) => setName(event.target.value)} />
        </label>
        <button type="submit" className="primary" disabled={busy}>
          Dodaj kategoriju
        </button>
      </form>
      {error && (
        <p role="alert" className="notice error">
          {error}
        </p>
      )}
      {categories === undefined ? (
        <p role="status">Učitavanje kategorija…</p>
      ) : (
        <ul className="admin-catalog">
          {categories.map((category) => (
            <CategoryRow key={`${category.id}:${category.name}:${category.displayOrder}`} category={category} />
          ))}
        </ul>
      )}
    </section>
  )
}

function IngredientRow({
  id,
  name: initialName,
}: {
  id: Id<"ingredients">

  name: string
}) {
  const rename = useMutation(api.catalogAdmin.renameIngredient)

  const remove = useMutation(api.catalogAdmin.deleteIngredient)

  const confirm = useConfirm()

  const [name, setName] = useState(initialName)

  const { busy, error, run } = useAction()

  const [editing, setEditing] = useState(false)

  if (!editing)
    return (
      <li className="catalog-row">
        <span>{initialName}</span>
        <button
          type="button"
          className="round-button"
          aria-label={`Izmeni ${initialName}`}
          onClick={() => setEditing(true)}
        >
          <Icon name="pencil" size={20} />
        </button>
      </li>
    )

  return (
    <li className="admin-catalog-row">
      <label>
        Naziv sastojka {initialName}
        <input value={name} maxLength={100} onChange={(event) => setName(event.target.value)} />
      </label>
      <div className="actions">
        <button
          type="button"
          disabled={busy || name.trim() === initialName}
          onClick={() => void run(() => rename({ id, name }))}
        >
          Sačuvaj {initialName}
        </button>
        <button
          type="button"
          className="danger"
          disabled={busy}
          onClick={async () => {
            if (
              await confirm({ title: `Obrisati sastojak „${initialName}“?`, confirmLabel: "Da, obriši", danger: true })
            )
              void run(() => remove({ id }))
          }}
        >
          Obriši {initialName}
        </button>
        <button type="button" onClick={() => setEditing(false)}>
          Zatvori
        </button>
      </div>
      {error && (
        <p role="alert" className="notice error">
          {error}
        </p>
      )}
    </li>
  )
}

function Ingredients() {
  const ingredients = useQuery(api.ingredients.list)

  const create = useMutation(api.catalogAdmin.createIngredient)

  const [name, setName] = useState("")

  const [search, setSearch] = useState("")

  const { busy, error, run } = useAction()

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (name.trim() && (await run(() => create({ name })))) setName("")
  }

  const key = normalize(search)

  const shown = (ingredients ?? []).filter((item) => !key || normalize(item.name).includes(key))

  return (
    <section className="panel" aria-labelledby="admin-ingredients-title">
      <h2 id="admin-ingredients-title" className="sr-only">
        Sastojci
      </h2>
      <form className="search-row" onSubmit={submit}>
        <label>
          Novi sastojak
          <input value={name} maxLength={100} onChange={(event) => setName(event.target.value)} />
        </label>
        <button type="submit" className="primary" disabled={busy}>
          Dodaj sastojak
        </button>
      </form>
      {error && (
        <p role="alert" className="notice error">
          {error}
        </p>
      )}
      <label>
        Pretraga kataloga
        <input value={search} maxLength={100} onChange={(event) => setSearch(event.target.value)} />
      </label>
      {ingredients === undefined ? (
        <p role="status">Učitavanje sastojaka…</p>
      ) : (
        <>
          <p className="muted">
            Prikazano {shown.length} od {ingredients.length}
          </p>
          <ul className="admin-catalog">
            {shown.map((item) => (
              <IngredientRow key={`${item.id}:${item.name}`} id={item.id} name={item.name} />
            ))}
          </ul>
        </>
      )}
    </section>
  )
}

/** One tab of the catalog: categories or ingredients, each row edited after the pencil. */
export default function AdminCatalog({ part }: { part: "categories" | "ingredients" }) {
  return part === "categories" ? <Categories /> : <Ingredients />
}
