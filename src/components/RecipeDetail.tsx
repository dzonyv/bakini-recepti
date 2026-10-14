import { useMutation, useQuery } from "convex/react"
import { useState } from "react"

import { api } from "../../convex/_generated/api"
import type { Id } from "../../convex/_generated/dataModel"
import { convexErrorMessage } from "../lib/errors"
import Icon from "./Icon"
import { difficultyLabels } from "./RecipeCard"
import RecipeImage from "./RecipeImage"

export default function RecipeDetail({
  id,
  onBack,
  onEdit,
}: {
  id: string

  onBack: () => void

  onEdit: () => void
}) {
  const recipe = useQuery(api.recipes.get, { id })

  const remove = useMutation(api.recipes.remove)

  const setFavorite = useMutation(api.favorites.set)

  const [confirming, setConfirming] = useState(false)

  const [busy, setBusy] = useState(false)

  const [error, setError] = useState("")

  async function toggleFavorite(favorite: boolean) {
    setBusy(true)

    setError("")

    try {
      await setFavorite({ recipeId: id as Id<"recipes">, favorite })
    } catch (failure) {
      setError(convexErrorMessage(failure))
    } finally {
      setBusy(false)
    }
  }

  async function confirmDelete() {
    setBusy(true)

    setError("")

    try {
      await remove({ id: id as Id<"recipes"> })

      onBack()
    } catch (failure) {
      setError(convexErrorMessage(failure))

      setBusy(false)
    }
  }

  return (
    <section>
      <button type="button" className="back-button" onClick={onBack}>
        <Icon name="arrowLeft" size={18} />
        Nazad
      </button>
      {recipe === undefined ? (
        <p role="status">Učitavanje recepta…</p>
      ) : (
        <article className="panel detail">
          <RecipeImage
            imageUrl={recipe.imageUrl}
            alt={`Slika recepta ${recipe.title}`}
            className="detail-image"
          />
          {recipe.category && (
            <span className="eyebrow">{recipe.category.name}</span>
          )}
          <h1>{recipe.title}</h1>
          <p className="recipe-meta">
            {recipe.prepTimeMinutes} min · {recipe.servings} porcija ·{" "}
            {difficultyLabels[recipe.difficulty]}
            {recipe.ownerName && ` · ${recipe.ownerName}`}
          </p>
          {recipe.description && (
            <p className="pre-wrap">{recipe.description}</p>
          )}
          <div className="actions">
            <button
              type="button"
              disabled={busy}
              aria-pressed={recipe.isFavorite}
              onClick={() => void toggleFavorite(!recipe.isFavorite)}
            >
              <Icon name="heart" size={19} filled={recipe.isFavorite} />
              {recipe.isFavorite ? "Ukloni iz omiljenih" : "Dodaj u omiljene"}
            </button>
            {recipe.canEdit && (
              <>
                <button type="button" disabled={busy} onClick={onEdit}>
                  Izmeni recept
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirming(true)}
                >
                  Obriši recept
                </button>
              </>
            )}
          </div>
          {confirming && (
            <div
              className="notice confirm-dialog"
              role="alertdialog"
              aria-label="Potvrda brisanja"
            >
              <p>Trajno obrisati recept „{recipe.title}“?</p>
              <button
                type="button"
                className="danger"
                disabled={busy}
                onClick={() => void confirmDelete()}
              >
                Da, obriši
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirming(false)}
              >
                Odustani
              </button>
            </div>
          )}
          {error && (
            <p role="alert" className="notice error">
              {error}
            </p>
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
