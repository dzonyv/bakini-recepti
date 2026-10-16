type Difficulty = "EASY" | "MEDIUM" | "HARD"

import { servingsLabel } from "../lib/servings"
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

  isNew = false,
}: {
  recipe: {
    title: string

    imageUrl: string | null

    prepTimeMinutes: number

    servings: number

    difficulty: Difficulty

    category: { name: string } | null

    isFavorite?: boolean
  }

  onOpen: () => void

  onFavorite?: () => void

  busy?: boolean

  /** Added by another member since this device's previous visit. */
  isNew?: boolean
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
        {isNew && <span className="new-badge">Novo</span>}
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
            <Icon name="clock" size={18} /> {recipe.prepTimeMinutes} min
          </span>
          <span>
            {recipe.servings} {servingsLabel(recipe.servings)}
          </span>
          <span className={`difficulty difficulty-${recipe.difficulty.toLowerCase()}`}>
            {difficultyLabels[recipe.difficulty]}
          </span>
        </div>
      </div>
    </article>
  )
}
