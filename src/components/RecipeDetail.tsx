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
    <section className="recipe-page">
      {recipe === undefined ? (
        <>
          <button type="button" className="back-button" onClick={onBack}>
            <Icon name="arrowLeft" size={20} />
            Nazad
          </button>
          <p role="status">Učitavanje recepta…</p>
        </>
      ) : (
        <article className="detail">
          <div className="detail-hero">
            <RecipeImage imageUrl={recipe.imageUrl} alt={`Slika recepta ${recipe.title}`} className="detail-image" />
            <button type="button" className="hero-button hero-back" onClick={onBack}>
              <Icon name="arrowLeft" size={22} />
              Nazad
            </button>
            <button
              type="button"
              className="hero-button hero-heart"
              disabled={busy}
              aria-pressed={recipe.isFavorite}
              aria-label={recipe.isFavorite ? "Ukloni iz omiljenih" : "Dodaj u omiljene"}
              onClick={() => void toggleFavorite(!recipe.isFavorite)}
            >
              <Icon name="heart" size={26} filled={recipe.isFavorite} />
            </button>
          </div>

          <div className="detail-body">
            {recipe.category && <span className="category-pill">{recipe.category.name}</span>}
            <h1>{recipe.title}</h1>
            {recipe.ownerName && <p className="muted detail-owner">Recept: {recipe.ownerName}</p>}

            <dl className="stat-tiles">
              <div>
                <dt>vreme</dt>
                <dd>{recipe.prepTimeMinutes} min</dd>
              </div>
              <div>
                <dt>porcija</dt>
                <dd>{recipe.servings}</dd>
              </div>
              <div>
                <dt>težina</dt>
                <dd>{difficultyLabels[recipe.difficulty]}</dd>
              </div>
            </dl>

            {recipe.description && <p className="pre-wrap detail-description">{recipe.description}</p>}

            {recipe.canEdit && (
              <div className="actions detail-actions">
                <button type="button" disabled={busy} onClick={onEdit}>
                  Izmeni recept
                </button>
                <button type="button" className="danger" disabled={busy} onClick={() => setConfirming(true)}>
                  Obriši recept
                </button>
              </div>
            )}
            {confirming && (
              <div className="notice confirm-dialog" role="alertdialog" aria-label="Potvrda brisanja">
                <p>Trajno obrisati recept „{recipe.title}“?</p>
                <div className="actions">
                  <button type="button" className="danger" disabled={busy} onClick={() => void confirmDelete()}>
                    Da, obriši
                  </button>
                  <button type="button" disabled={busy} onClick={() => setConfirming(false)}>
                    Odustani
                  </button>
                </div>
              </div>
            )}
            {error && (
              <p role="alert" className="notice error">
                {error}
              </p>
            )}

            <h2>Sastojci</h2>
            <ul className="ingredient-table">
              {recipe.ingredients.map((item) => (
                <li key={item.position}>
                  <strong>
                    {item.quantity !== null && formatQuantity(item.quantity)}
                    {item.unit && ` ${item.unit}`}
                  </strong>
                  <span>
                    {item.name}
                    {item.note && <span className="muted"> — {item.note}</span>}
                  </span>
                </li>
              ))}
            </ul>

            <h2>Priprema</h2>
            <ol className="step-cards">
              {recipe.steps.map((step) => (
                <li key={step.position}>
                  <span className="step-number" aria-hidden="true">
                    {step.position}
                  </span>
                  <span className="pre-wrap">{step.instruction}</span>
                </li>
              ))}
            </ol>
          </div>
        </article>
      )}
    </section>
  )
}

/** Serbian decimal comma: 0.5 -> "0,5". */
export function formatQuantity(quantity: number) {
  return String(quantity).replace(".", ",")
}
