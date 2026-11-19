import { useMutation, useQuery } from "convex/react"
import { lazy, Suspense, useCallback, useState } from "react"

import { api } from "../../convex/_generated/api"
import type { Id } from "../../convex/_generated/dataModel"
import { convexErrorMessage } from "../lib/errors"
import { MAX_SERVINGS, MIN_SERVINGS, scaleQuantity, servingsLabel } from "../lib/servings"
import useWakeLock, { offerKeepScreenOn } from "../lib/useWakeLock"
import Icon from "./Icon"
import { difficultyLabels } from "./RecipeCard"
import RecipeImage from "./RecipeImage"
import RecipeJournal from "./RecipeJournal"
import { StepText } from "./Timers"
import Tip, { firstUnseenTip } from "./Tip"
import { splitDurations } from "../lib/durations"
import { useConfirm } from "./ConfirmDialog"
import DayPicker from "./DayPicker"
import { dayLabel } from "../lib/week"

// Opened only while cooking, so it loads on demand.
const CookingMode = lazy(() => import("./CookingMode"))

export default function RecipeDetail({
  id,
  onBack,
  onEdit,
  simple = false,
}: {
  id: string

  onBack: () => void

  onEdit: () => void

  /** Simple mode: reading and cooking only; planning, sharing, editing and notes stay in the full app. */
  simple?: boolean
}) {
  const recipe = useQuery(api.recipes.get, { id })

  const remove = useMutation(api.recipes.remove)

  const setFavorite = useMutation(api.favorites.set)

  const confirm = useConfirm()

  const [busy, setBusy] = useState(false)

  const [error, setError] = useState("")

  // Servings the ingredient amounts are shown for; undefined means the recipe's own.
  const [servings, setServings] = useState<number>()

  // Ticked ingredients and finished steps, by position; they last while the recipe is open.
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set())

  const [keepAwake, setKeepAwake] = useState(false)

  const [cooking, setCooking] = useState(false)

  const [shareStatus, setShareStatus] = useState("")

  const [planning, setPlanning] = useState(false)

  const closePlanning = useCallback(() => setPlanning(false), [])

  const addToShopping = useMutation(api.shopping.addRecipe)

  const planDay = useMutation(api.mealPlan.add)

  const [listStatus, setListStatus] = useState("")

  async function plan(day: string) {
    setPlanning(false)
    setListStatus("")
    setError("")
    try {
      await planDay({ day, recipeId: id as Id<"recipes"> })
      setShareStatus(`Dodato u jelovnik: ${dayLabel(day)}.`)
    } catch (failure) {
      setError(convexErrorMessage(failure))
    }
  }

  async function shop(servings: number) {
    setListStatus("")
    setError("")
    try {
      const result = await addToShopping({ recipeId: id as Id<"recipes">, servings })
      setListStatus(
        `Na spisak za kupovinu je dodato ${result.added} sastojaka.` +
          (result.skipped.length ? ` Preskočeno jer je u ostavi: ${result.skipped.join(", ")}.` : ""),
      )
    } catch (failure) {
      setError(convexErrorMessage(failure))
    }
  }

  useWakeLock(keepAwake)

  function toggle(key: string) {
    setTicked((old) => {
      const next = new Set(old)
      if (!next.delete(key)) next.add(key)
      return next
    })
  }

  async function share(title: string) {
    const url = window.location.href
    setShareStatus("")
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title, text: "Recept: " + title, url })
      } catch {
        // Closing the share menu is not an error.
      }
      return
    }
    try {
      await navigator.clipboard.writeText(url)
      setShareStatus("Link do recepta je kopiran.")
    } catch {
      setShareStatus("Kopirajte adresu stranice iz browsera.")
    }
  }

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

  async function askDelete() {
    if (
      !recipe ||
      !(await confirm({
        title: `Trajno obrisati recept „${recipe.title}“?`,
        message: "Recept nestaje i iz omiljenih kod svih članova. Ovo se ne može poništiti.",
        confirmLabel: "Da, obriši",
        danger: true,
      }))
    )
      return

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

  // A recipe saved before the limit of 99 servings is shown and shopped for at most 99.
  const shownServings = recipe ? Math.min(servings ?? recipe.servings, MAX_SERVINGS) : 0

  const hasDuration = !!recipe?.steps.some((step) => splitDurations(step.instruction).some((part) => part.seconds))

  // One tip per visit: the timer where a step names a time, else cooking mode. Picked once the
  // recipe has loaded, so it does not jump while reading.
  const [tip, setTip] = useState<"timer" | "cooking">()

  if (recipe && tip === undefined && !simple) {
    const next = firstUnseenTip<"timer" | "cooking">(hasDuration ? ["timer", "cooking"] : ["cooking"])
    if (next) setTip(next)
  }

  const amount = (quantity: number | null, unit: string | null) =>
    [
      quantity !== null && recipe ? formatQuantity(scaleQuantity(quantity, recipe.servings, shownServings)) : "",
      unit ?? "",
    ]
      .filter(Boolean)
      .join(" ")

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
            {/* Simple mode has "Nazad" in its own header. */}
            {!simple && (
              <button type="button" className="hero-button hero-back" onClick={onBack}>
                <Icon name="arrowLeft" size={22} />
                Nazad
              </button>
            )}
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

            {simple && recipe.steps.length > 0 && (
              <button type="button" className="primary simple-cook" onClick={() => setCooking(true)}>
                <Icon name="chef" size={30} />
                Počni kuvanje
              </button>
            )}
            {!simple && (
              <div className="detail-tools">
                {recipe.steps.length > 0 && (
                  <button type="button" className="primary" onClick={() => setCooking(true)}>
                    <Icon name="chef" size={22} />
                    Kuvaj korak po korak
                  </button>
                )}
                {offerKeepScreenOn() && (
                  <button type="button" aria-pressed={keepAwake} onClick={() => setKeepAwake(!keepAwake)}>
                    <Icon name="sun" size={22} />
                    {keepAwake ? "Ekran ostaje upaljen" : "Ne gasi ekran"}
                  </button>
                )}
                <button type="button" onClick={() => setPlanning(true)}>
                  <Icon name="calendar" size={22} />
                  U jelovnik
                </button>
                <button type="button" onClick={() => void share(recipe.title)}>
                  <Icon name="share" size={22} />
                  Podeli
                </button>
                <button type="button" className="print-button" onClick={() => window.print()}>
                  <Icon name="printer" size={22} />
                  Štampaj
                </button>
              </div>
            )}
            {tip === "cooking" && recipe.steps.length > 0 && (
              <Tip id="cooking">
                „Kuvaj korak po korak” pokazuje jedan korak po ekranu, velikim slovima, a ekran se ne gasi.
              </Tip>
            )}
            {shareStatus && (
              <p role="status" className="muted">
                {shareStatus}
              </p>
            )}

            {recipe.canEdit && !simple && (
              <div className="actions detail-actions">
                <button type="button" disabled={busy} onClick={onEdit}>
                  Izmeni recept
                </button>
                <button type="button" className="danger" disabled={busy} onClick={() => void askDelete()}>
                  Obriši recept
                </button>
              </div>
            )}
            {error && (
              <p role="alert" className="notice error">
                {error}
              </p>
            )}

            <div className="ingredients-head">
              <h2>Sastojci</h2>
              <div className="servings-stepper" role="group" aria-label="Broj porcija">
                <button
                  type="button"
                  aria-label="Manje porcija"
                  disabled={shownServings <= MIN_SERVINGS}
                  onClick={() => setServings(shownServings - 1)}
                >
                  <Icon name="minus" size={20} />
                </button>
                <output aria-live="polite">
                  {shownServings} {servingsLabel(shownServings)}
                </output>
                <button
                  type="button"
                  aria-label="Više porcija"
                  disabled={shownServings >= MAX_SERVINGS}
                  onClick={() => setServings(shownServings + 1)}
                >
                  <Icon name="plus" size={20} />
                </button>
              </div>
            </div>
            {shownServings !== recipe.servings && (
              <p className="muted servings-note">
                Količine su preračunate za {shownServings} {servingsLabel(shownServings)} (recept je za{" "}
                {recipe.servings}).{" "}
                <button type="button" className="link-button" onClick={() => setServings(undefined)}>
                  Vrati
                </button>
              </p>
            )}
            <ul className="ingredient-table">
              {recipe.ingredients.map((item) => (
                <li key={item.position} className={ticked.has(`i${item.position}`) ? "is-ticked" : undefined}>
                  <label>
                    <input
                      type="checkbox"
                      checked={ticked.has(`i${item.position}`)}
                      onChange={() => toggle(`i${item.position}`)}
                    />
                    <strong>{amount(item.quantity, item.unit)}</strong>
                    <span>
                      {item.name}
                      {item.note && <span className="muted"> — {item.note}</span>}
                    </span>
                  </label>
                </li>
              ))}
            </ul>

            {recipe.ingredients.length > 0 && !simple && (
              <div className="to-shopping">
                <button type="button" onClick={() => void shop(shownServings)}>
                  <Icon name="basket" size={22} />
                  Na spisak za kupovinu
                </button>
                {listStatus && (
                  <p role="status" className="muted">
                    {listStatus}
                  </p>
                )}
              </div>
            )}

            <h2>Priprema</h2>
            {tip === "timer" && (
              <Tip id="timer">dodirnite zeleno vreme u koraku, na primer „40 minuta”, i tajmer kreće sam.</Tip>
            )}
            <ol className="step-cards">
              {recipe.steps.map((step) => (
                <li key={step.position} className={ticked.has(`s${step.position}`) ? "is-ticked" : undefined}>
                  <label>
                    <input
                      type="checkbox"
                      className="sr-only"
                      checked={ticked.has(`s${step.position}`)}
                      onChange={() => toggle(`s${step.position}`)}
                      aria-label={`Korak ${step.position} je gotov`}
                    />
                    <span className="step-number" aria-hidden="true">
                      {ticked.has(`s${step.position}`) ? <Icon name="check" size={20} /> : step.position}
                    </span>
                    <span className="pre-wrap">
                      <StepText text={step.instruction} title={recipe.title} step={step.position} />
                    </span>
                  </label>
                </li>
              ))}
            </ol>
            <p className="muted tick-hint">Dodirnite sastojak ili korak da ga označite kao završen.</p>

            {!simple && <RecipeJournal recipeId={recipe.id} />}

            {planning && <DayPicker title="U jelovnik za…" onPick={(day) => void plan(day)} onClose={closePlanning} />}

            {cooking && (
              <Suspense fallback={null}>
                <CookingMode
                  title={recipe.title}
                  ingredients={recipe.ingredients.map((item) => ({
                    key: item.position,
                    amount: amount(item.quantity, item.unit),
                    name: item.name,
                    note: item.note,
                  }))}
                  steps={recipe.steps.map((step) => step.instruction)}
                  onClose={() => setCooking(false)}
                />
              </Suspense>
            )}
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
