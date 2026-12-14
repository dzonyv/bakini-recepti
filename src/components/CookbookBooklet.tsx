import type { FunctionReturnType } from "convex/server"
import { forwardRef, useState } from "react"

import type { api } from "../../convex/_generated/api"
import { arrangeCookbook, coverDate, recipeCountLabel } from "../lib/cookbook"
import { formatMinutes } from "../lib/durations"
import { formatQuantity } from "./RecipeDetail"
import { difficultyLabels } from "./RecipeCard"

export type CookbookRecipe = FunctionReturnType<typeof api.recipes.cookbook>[number]

/**
 * The printed family cookbook: a cover, the contents by category and one recipe per page. On
 * screen every page is a sheet of paper; printing (or "Sačuvaj kao PDF") turns each sheet into
 * a real page through the print styles in index.css.
 */
const CookbookBooklet = forwardRef<
  HTMLDivElement,
  {
    recipes: readonly CookbookRecipe[]

    title: string

    dedication: string

    photos: boolean

    date?: Date
  }
>(function CookbookBooklet({ recipes, title, dedication, photos, date }, ref) {
  const chapters = arrangeCookbook(recipes)

  // A photo that fails to load is left out, so its page shows no empty frame.
  const [failed, setFailed] = useState<ReadonlySet<string>>(new Set())

  return (
    <div className="booklet" ref={ref}>
      <section className="booklet-sheet booklet-cover" aria-label="Naslovna strana">
        <div className="booklet-frame" aria-hidden="true" />
        <div className="booklet-ornament" aria-hidden="true">
          ✻ ✻ ✻
        </div>
        <p className="booklet-kicker">Porodični kuvar</p>
        <h2 className="booklet-title">{title}</h2>
        {dedication && <p className="booklet-dedication">{dedication}</p>}
        <p className="booklet-meta">
          <strong>{recipeCountLabel(recipes.length)}</strong> · {coverDate(date)}
        </p>
      </section>

      <section className="booklet-sheet booklet-toc" aria-labelledby="booklet-toc-title">
        <h2 id="booklet-toc-title">Sadržaj</h2>
        {chapters.map((chapter) => (
          <div key={chapter.name}>
            <h3>{chapter.name}</h3>
            <ol>
              {chapter.recipes.map(({ number, recipe }) => (
                <li key={recipe.id}>
                  <span className="booklet-no">{number}</span>
                  <span>{recipe.title}</span>
                  {recipe.ownerName && <span className="booklet-who">{recipe.ownerName}</span>}
                </li>
              ))}
            </ol>
          </div>
        ))}
      </section>

      {chapters.flatMap((chapter) =>
        chapter.recipes.map(({ number, recipe }) => (
          <article key={recipe.id} className="booklet-sheet booklet-recipe" aria-label={`${number}. ${recipe.title}`}>
            <div className="booklet-head">
              <span>{chapter.name}</span>
              <span className="booklet-no">{number}</span>
            </div>
            <h2>{recipe.title}</h2>
            {recipe.origin && <p className="booklet-origin">Od: {recipe.origin}</p>}
            {recipe.ownerName && <p className="booklet-owner">Recept: {recipe.ownerName}</p>}
            {photos && recipe.imageUrl && !failed.has(recipe.id) && (
              <img
                className="booklet-photo"
                src={recipe.imageUrl}
                alt=""
                referrerPolicy="no-referrer"
                onError={() => setFailed((old) => new Set(old).add(recipe.id))}
              />
            )}
            <dl className="booklet-stats">
              <div>
                <dt>vreme</dt>
                <dd>{formatMinutes(recipe.prepTimeMinutes)}</dd>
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
            {recipe.description && <p className="booklet-description pre-wrap">{recipe.description}</p>}
            <div className="booklet-columns">
              {recipe.ingredients.length > 0 && (
                <div>
                  <h3>Sastojci</h3>
                  <ul className="booklet-ingredients">
                    {recipe.ingredients.map((item) => (
                      <li key={item.position}>
                        <strong>
                          {[item.quantity !== null ? formatQuantity(item.quantity) : "", item.unit ?? ""]
                            .filter(Boolean)
                            .join(" ")}
                        </strong>
                        <span>
                          {item.name}
                          {item.note && ` — ${item.note}`}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {recipe.steps.length > 0 && (
                <div>
                  <h3>Priprema</h3>
                  <ol className="booklet-steps">
                    {recipe.steps.map((step, index) => (
                      <li key={index} className="pre-wrap">
                        {step}
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </div>
          </article>
        )),
      )}
    </div>
  )
})

export default CookbookBooklet
