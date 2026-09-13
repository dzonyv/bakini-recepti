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
  recipe: RecipeSummary

  onOpen: () => void

  onFavorite: () => void

  busy: boolean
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
        <span className="category-badge">{recipe.category.name}</span>
        <button
          className="heart"
          disabled={busy}
          onClick={onFavorite}
          aria-label={`${
            recipe.isFavorite ? "Ukloni iz omiljenih" : "Dodaj u omiljene"
          }: ${recipe.title}`}
          aria-pressed={recipe.isFavorite}
        >
          <Icon name="heart" size={21} filled={recipe.isFavorite} />
        </button>
      </div>
      <div className="card-content">
        <button className="recipe-title" onClick={onOpen}>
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
