import { useQuery } from "convex/react"

import { api } from "../../convex/_generated/api"
import Icon from "../components/Icon"
import { difficultyLabels } from "../components/RecipeCard"
import RecipeImage from "../components/RecipeImage"

export default function FamilyRecipeDetail({
  id,
  onBack,
}: {
  id: string
  onBack: () => void
}) {
  const recipe = useQuery(api.recipes.get, { id })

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
