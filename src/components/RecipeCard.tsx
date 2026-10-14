import type { RecipeSummary } from "../api/types"

import Icon from "./Icon"

import RecipeImage from "./RecipeImage"

export const difficultyLabels = {
  EASY: "Lako",

  MEDIUM: "Srednje",

  HARD: "Teško",
}

export default function RecipeCard({
  recipe,

  onOpen,

  onFavorite,

  busy,
}: {
  // Structural, so the Convex data layer (string ids, no favorites yet) can reuse the card.
  recipe: Pick<
    RecipeSummary,
    "title" | "imageUrl" | "prepTimeMinutes" | "servings" | "difficulty"
  > & {
    category: { name: string } | null

    isFavorite?: boolean
  }

  onOpen: () => void

  onFavorite?: () => void

  busy?: boolean
}) {
  return (
    <article className="recipe-card">
      <div className="recipe-photo">
        <RecipeImage
          imageUrl={recipe.imageUrl}
          alt=""
          className="recipe-image"
          decorative
        />
        {recipe.category && (
          <span className="category-badge">{recipe.category.name}</span>
        )}
        {onFavorite && (
          <button
            type="button"
            className="heart"
            disabled={busy}
            onClick={onFavorite}
            aria-label={`${
              recipe.isFavorite ? "Ukloni iz omiljenih" : "Dodaj u omiljene"
            }: ${recipe.title}`}
            aria-pressed={!!recipe.isFavorite}
          >
            <Icon name="heart" size={21} filled={!!recipe.isFavorite} />
          </button>
        )}
      </div>
      <div className="card-content">
        <button type="button" className="recipe-title" onClick={onOpen}>
          {recipe.title}
        </button>
        <div className="recipe-meta">
          <span>
            <Icon name="clock" size={15} /> {recipe.prepTimeMinutes} min
          </span>
          <span>{recipe.servings} por.</span>
          <span className="difficulty">
            {difficultyLabels[recipe.difficulty]}
          </span>
        </div>
      </div>
    </article>
  )
}
