type Difficulty = "EASY" | "MEDIUM" | "HARD"

import { formatMinutes } from "../lib/durations"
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

    /** Who the recipe comes from; offline copies saved before the field lack it. */
    origin?: string | null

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
    // The whole card opens the recipe with a mouse or a finger; the title stays the button that
    // keyboards and screen readers use (its click reaches the card), the heart only toggles.
    <article className="recipe-card" onClick={onOpen}>
      <div className="recipe-photo">
        <RecipeImage imageUrl={recipe.imageUrl} alt="" className="recipe-image" decorative />
        {recipe.category && <span className="category-badge">{recipe.category.name}</span>}
        {isNew && <span className="new-badge">Novo</span>}
        {onFavorite && (
          <button
            type="button"
            className="heart"
            disabled={busy}
            onClick={(event) => {
              event.stopPropagation()
              onFavorite()
            }}
            aria-label={`${recipe.isFavorite ? "Ukloni iz omiljenih" : "Dodaj u omiljene"}: ${recipe.title}`}
            aria-pressed={!!recipe.isFavorite}
          >
            <Icon name="heart" size={21} filled={!!recipe.isFavorite} />
          </button>
        )}
      </div>
      <div className="card-content">
        <button type="button" className="recipe-title">
          {recipe.title}
        </button>
        {recipe.origin && <p className="recipe-origin">Od: {recipe.origin}</p>}
        <div className="recipe-meta">
          <span>
            <Icon name="clock" size={18} /> {formatMinutes(recipe.prepTimeMinutes)}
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
