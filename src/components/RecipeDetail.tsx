import { useEffect, useRef, useState } from "react"

import { api } from "../api/client"

import type { RecipeDetail as Detail } from "../api/types"

import useResource from "../hooks/useResource"

import Feedback from "./Feedback"

import { difficultyLabels } from "./RecipeCard"

import Icon from "./Icon"

import RecipeImage from "./RecipeImage"

export default function RecipeDetail({
  id,

  onBack,

  onEdit,

  onDeleted,
}: {
  id: number

  onBack: () => void

  onEdit: (recipe: Detail) => void

  onDeleted: () => void
}) {
  const result = useResource<Detail>(`/recipes/${id}`)

  const [busy, setBusy] = useState(false)

  const [confirmDelete, setConfirmDelete] = useState(false)

  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    if (confirmDelete && dialog.current && !dialog.current.open) {
      if (dialog.current.showModal) dialog.current.showModal()
      else dialog.current.setAttribute("open", "")
    }
  }, [confirmDelete])

  const [error, setError] = useState<unknown>()

  async function mutate(remove: boolean) {
    if (busy || !result.data) return

    setBusy(true)

    setError(undefined)

    try {
      await api.request<void>(
        remove ? `/recipes/${id}` : `/me/favorites/${id}`,

        { method: remove || result.data.isFavorite ? "DELETE" : "PUT" },
      )

      if (remove) onDeleted()
      else result.reload()
    } catch (failure) {
      setError(failure)
    } finally {
      setBusy(false)
    }
  }

  const recipe = result.data

  return (
    <section>
      <button className="back-button" onClick={onBack}>
        <Icon name="arrowLeft" size={18} />
        Nazad
      </button>
      {result.loading && !result.data && (
        <p role="status">Učitavanje recepta…</p>
      )}
      {result.error !== undefined && (
        <Feedback error={result.error} retry={result.reload} />
      )}
      {error !== undefined && <Feedback error={error} />}
      {recipe && (
        <article className="panel detail">
          <RecipeImage
            imageUrl={recipe.imageUrl}
            alt={`Slika recepta ${recipe.title}`}
            className="detail-image"
          />
          <span className="eyebrow">{recipe.category.name}</span>
          <h1>{recipe.title}</h1>
          <p className="recipe-meta">
            {recipe.prepTimeMinutes} min · {recipe.servings} porcija ·{" "}
            {difficultyLabels[recipe.difficulty]}
          </p>
          {recipe.description && (
            <p className="pre-wrap">{recipe.description}</p>
          )}
          <div className="actions">
            <button
              disabled={busy}
              aria-pressed={recipe.isFavorite}
              onClick={() => void mutate(false)}
            >
              <Icon name="heart" size={19} filled={recipe.isFavorite} />
              {recipe.isFavorite ? "Ukloni iz omiljenih" : "Dodaj u omiljene"}
            </button>
            {recipe.canEdit && (
              <button disabled={busy} onClick={() => onEdit(recipe)}>
                Izmeni recept
              </button>
            )}
            {recipe.canEdit && (
              <button disabled={busy} onClick={() => setConfirmDelete(true)}>
                Obriši recept
              </button>
            )}
          </div>
          {confirmDelete && (
            <dialog
              ref={dialog}
              className="confirm-dialog panel"
              aria-label="Potvrda brisanja"
              onClose={() => setConfirmDelete(false)}
            >
              <p>Trajno obrisati recept „{recipe.title}“?</p>
              <button
                className="danger"
                disabled={busy}
                onClick={() => void mutate(true)}
              >
                Da, obriši
              </button>
              <button disabled={busy} onClick={() => dialog.current?.close()}>
                Odustani
              </button>
            </dialog>
          )}
          <h2>Sastojci</h2>
          <ul className="ingredients">
            {recipe.ingredients.map((item) => (
              <li key={item.position}>
                {item.quantity !== null && `${item.quantity} `}
                {item.unit && `${item.unit} `}
                {item.name}
                {item.note && ` — ${item.note}`}
              </li>
            ))}
          </ul>
          <h2>Priprema</h2>
          <ol className="steps">
            {recipe.steps.map((step) => (
              <li key={step.position} className="pre-wrap">
                {step.instruction}
              </li>
            ))}
          </ol>
        </article>
      )}
    </section>
  )
}
