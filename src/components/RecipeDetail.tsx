import { useMutation, useQuery } from "convex/react"
import { lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from "react"

import { api } from "../../convex/_generated/api"
import type { Id } from "../../convex/_generated/dataModel"
import { convexErrorMessage } from "../lib/errors"
import { newShareToken, shareUrl } from "../lib/shareLink"
import { MAX_SERVINGS, MIN_SERVINGS, scaleQuantity, servingsLabel } from "../lib/servings"
import { shoppingAddedMessage } from "../lib/shoppingAdded"
import useWakeLock, { offerKeepScreenOn } from "../lib/useWakeLock"
import Icon from "./Icon"
import { difficultyLabels } from "./RecipeCard"
import RecipeImage from "./RecipeImage"
import RecipeJournal from "./RecipeJournal"
import { StepText } from "./Timers"
import Tip, { firstUnseenTip } from "./Tip"
import { formatMinutes, splitDurations } from "../lib/durations"
import { useConfirm } from "./ConfirmDialog"
import DayPicker from "./DayPicker"
import { dayLabel, MONTHS } from "../lib/week"
import { readOfflineRecipe, removeOfflineRecipe, saveOfflineRecipe, type OfflineRecipe } from "../lib/offlineStore"
import { screenHash } from "../lib/route"
import useOnline from "../lib/useOnline"

// Opened only while cooking, so it loads on demand.
const CookingMode = lazy(() => import("./CookingMode"))

type DetailProps = {
  id: string

  onBack: () => void

  onEdit: () => void

  /** Simple mode: reading and cooking only; planning, sharing, editing and notes stay in the full app. */
  simple?: boolean
}

/** What the recipe page changes on the server; absent when the app opened without the internet. */
export type RecipeActions = {
  remove: (args: { id: Id<"recipes"> }) => Promise<unknown>

  /** Administrator only: removes another member's recipe. */
  adminRemove: (args: { id: Id<"recipes"> }) => Promise<unknown>

  setFavorite: (args: { recipeId: Id<"recipes">; favorite: boolean }) => Promise<unknown>

  addToShopping: (args: { recipeId: Id<"recipes">; servings: number }) => Promise<{ added: number; skipped: string[] }>

  planDay: (args: { day: string; recipeId: Id<"recipes">; servings: number }) => Promise<unknown>
}

/** The recipe's link for people without an account, and how to make and stop it. */
export type Sharing = {
  /** Null without a working link, undefined until known. */
  active: { token: string; expiresAt: number; canStop: boolean } | null | undefined

  create: (args: { recipeId: Id<"recipes">; token: string; mode: "create" | "renew" }) => Promise<unknown>

  stop: (args: { recipeId: Id<"recipes"> }) => Promise<{ stillShared: boolean }>
}

/**
 * Every recipe opened with a connection is saved on the device; while the server cannot answer,
 * the saved copy is shown instead of waiting.
 */
export function useOfflineRecipe(id: string, live: OfflineRecipe | undefined) {
  const [saved, setSaved] = useState<{ id: string; recipe: OfflineRecipe }>()

  useEffect(() => {
    if (live) void saveOfflineRecipe(live)
  }, [live])

  const waiting = live === undefined

  useEffect(() => {
    if (!waiting) return
    let cancelled = false
    void readOfflineRecipe(id).then((recipe) => {
      if (!cancelled && recipe) setSaved({ id, recipe })
    })
    return () => {
      cancelled = true
    }
  }, [id, waiting])

  return saved?.id === id ? saved.recipe : undefined
}

export default function RecipeDetail(props: DetailProps) {
  const live = useQuery(api.recipes.get, { id: props.id })

  const saved = useOfflineRecipe(props.id, live)

  const online = useOnline()

  const actions: RecipeActions = {
    remove: useMutation(api.recipes.remove),
    adminRemove: useMutation(api.recipes.adminRemove),
    setFavorite: useMutation(api.favorites.set),
    addToShopping: useMutation(api.shopping.addRecipe),
    planDay: useMutation(api.mealPlan.add),
  }

  const sharing: Sharing = {
    active: useQuery(api.shares.active, props.simple ? "skip" : { recipeId: props.id }),
    create: useMutation(api.shares.create),
    stop: useMutation(api.shares.stop),
  }

  return (
    <RecipeView
      {...props}
      recipe={live ?? saved}
      offline={!online}
      actions={actions}
      sharing={sharing}
      journal={(recipeId, offline) => <RecipeJournal recipeId={recipeId} offline={offline} />}
    />
  )
}

/**
 * The recipe page itself. Without a connection (`offline`, or no `actions` at all) it still reads,
 * scales, ticks and cooks; changes wait until the connection is back.
 */
export function RecipeView({
  id,
  onBack,
  onEdit,
  simple = false,
  recipe,
  offline,
  shared = false,
  actions,
  sharing,
  journal,
}: DetailProps & {
  recipe: OfflineRecipe | undefined

  offline: boolean

  /** Opened from a shared link without an account: everything that needs one is left out. */
  shared?: boolean

  actions?: RecipeActions

  sharing?: Sharing

  /** Stays on the page while the connection drops, so an unsaved note is not lost. */
  journal?: (recipeId: Id<"recipes">, offline: boolean) => ReactNode
}) {
  const locked = offline || !actions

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

  const [listStatus, setListStatus] = useState("")

  // True while the recipe is going on the shopping list: a second tap would add every amount
  // again, because the server adds to unticked items of the same unit.
  const shopping = useRef(false)

  const [shoppingBusy, setShoppingBusy] = useState(false)

  async function plan(day: string, servings: number) {
    setPlanning(false)
    setListStatus("")
    setError("")
    if (!actions) return
    try {
      await actions.planDay({ day, recipeId: id as Id<"recipes">, servings })
      setShareStatus(`Dodato u jelovnik: ${dayLabel(day)}, ${servings} ${servingsLabel(servings)}.`)
    } catch (failure) {
      setError(convexErrorMessage(failure))
    }
  }

  async function shop(servings: number) {
    setListStatus("")
    setError("")
    if (!actions || shopping.current) return
    shopping.current = true
    setShoppingBusy(true)
    try {
      const result = await actions.addToShopping({ recipeId: id as Id<"recipes">, servings })
      setListStatus(shoppingAddedMessage(result))
    } catch (failure) {
      setError(convexErrorMessage(failure))
    } finally {
      shopping.current = false
      setShoppingBusy(false)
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

  const [sharingBusy, setSharingBusy] = useState(false)
  const waitingForLink = !locked && sharing && sharing.active === undefined

  /**
   * Opens the phone's share menu, or copies the link. Says what happened to the link, or
   * nothing when the menu was closed without sharing.
   */
  async function send(title: string, url: string) {
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title, text: "Recept: " + title, url })
        return { message: "Link je podeljen." }
      } catch (error) {
        // Respect cancellation. Other failures can still fall back to copying the same URL.
        if (error instanceof DOMException && error.name === "AbortError") return undefined
      }
    }
    try {
      await navigator.clipboard.writeText(url)
      return { message: "Link do recepta je kopiran." }
    } catch {
      return { message: `Kopirajte ovaj link: ${url}`, manual: true }
    }
  }

  async function share(title: string) {
    setShareStatus("")
    setError("")
    if (!sharing || locked) {
      // The server cannot save a link now; the recipe's own address still works for members.
      const address = window.location.href.split("#")[0] + screenHash({ kind: "detail", id })
      const sent = await send(title, address)
      if (sent) setShareStatus(`${sent.message} Bez interneta se šalje link koji otvaraju samo članovi sa nalogom.`)
      return
    }
    if (sharing.active === undefined || sharingBusy) return
    const recipeId = id as Id<"recipes">
    // The query does not run again when time passes, so a recipe left open can still hold a link
    // that has expired meanwhile; sending it would give the recipient a dead link.
    const working = sharing.active && sharing.active.expiresAt > Date.now() + MIN_LEFT_MS ? sharing.active : null
    const token = working?.token ?? newShareToken()
    setSharingBusy(true)
    let saving = true
    const save = (mode: "create" | "renew") =>
      sharing
        .create({ recipeId, token, mode })
        .then(
          () => undefined,
          (failure: unknown) => convexErrorMessage(failure),
        )
        .finally(() => {
          saving = false
        })
    // A new link is saved at the tap: sharing often puts the app in the background, where saving
    // could wait or never happen. The menu opens meanwhile, because phones allow it only right
    // after the tap. Closing the menu leaves a saved link that nobody has and nobody can guess.
    const saved = working ? undefined : save("create")
    const sent = await send(title, shareUrl({ recipeId, token }))
    if (sent && saving) setShareStatus("Link se čuva, ne zatvarajte recept…")
    // A working link already opens for at least MIN_LEFT_MS, so it is only extended, and only
    // once it was really sent.
    const extend = !saved && sent && !sent.manual
    const failure = await (saved ?? (extend ? save("renew") : undefined))
    if (failure) {
      setShareStatus("")
      setError(`${saved ? "Link nije sačuvan i ne otvara se bez naloga." : "Link nije produžen."} ${failure}`)
    } else if (sent) {
      setShareStatus(saved || extend ? `${sent.message} Otvara se i bez naloga i važi 30 dana.` : sent.message)
    }
    setSharingBusy(false)
  }

  async function stopSharing() {
    if (!sharing) return
    setBusy(true)
    setError("")
    setShareStatus("")
    try {
      const { stillShared } = await sharing.stop({ recipeId: id as Id<"recipes"> })
      setShareStatus(
        stillShared
          ? "Vaš link je isključen. Recept je i dalje podeljen linkom drugog člana."
          : "Deljenje je prekinuto. Link više ne otvara recept bez naloga.",
      )
    } catch (failure) {
      setError(convexErrorMessage(failure))
    } finally {
      setBusy(false)
    }
  }

  async function toggleFavorite(favorite: boolean) {
    if (!actions) return
    setBusy(true)

    setError("")

    try {
      await actions.setFavorite({ recipeId: id as Id<"recipes">, favorite })
    } catch (failure) {
      setError(convexErrorMessage(failure))
    } finally {
      setBusy(false)
    }
  }

  async function askDelete(asAdmin: boolean) {
    if (
      !recipe ||
      !actions ||
      !(await confirm(
        asAdmin
          ? {
              title: `Ukloniti tuđi recept „${recipe.title}“?`,
              message:
                (recipe.ownerName ? `Recept je dodao/la ${recipe.ownerName}. ` : "") +
                "Nestaje za sve članove, zajedno sa omiljenima, jelovnicima, beleškama, istorijom kuvanja i fotografijom. Ovo se ne može poništiti.",
              confirmLabel: "Da, ukloni",
              danger: true,
            }
          : {
              title: `Trajno obrisati recept „${recipe.title}“?`,
              message:
                "Recept nestaje za sve članove. Sa njim se brišu i njihovi omiljeni, jelovnici, beleške i istorija kuvanja za ovaj recept, kao i fotografija. Ovo se ne može poništiti.",
              confirmLabel: "Da, obriši",
              danger: true,
            },
      ))
    )
      return

    setBusy(true)

    setError("")

    try {
      await (asAdmin ? actions.adminRemove : actions.remove)({ id: id as Id<"recipes"> })
      void removeOfflineRecipe(id)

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

  if (recipe && tip === undefined && !simple && !shared) {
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
            {!simple && !shared && (
              <button type="button" className="hero-button hero-back" onClick={onBack}>
                <Icon name="arrowLeft" size={22} />
                Nazad
              </button>
            )}
            {!shared && (
              <button
                type="button"
                className="hero-button hero-heart"
                disabled={busy || locked}
                aria-pressed={recipe.isFavorite}
                aria-label={recipe.isFavorite ? "Ukloni iz omiljenih" : "Dodaj u omiljene"}
                onClick={() => void toggleFavorite(!recipe.isFavorite)}
              >
                <Icon name="heart" size={26} filled={recipe.isFavorite} />
              </button>
            )}
          </div>

          <div className="detail-body">
            {recipe.category && <span className="category-pill">{recipe.category.name}</span>}
            <h1>{recipe.title}</h1>
            {/* Offline copies saved before the origin existed have no such field. */}
            {recipe.origin && <p className="detail-origin">Od: {recipe.origin}</p>}
            {recipe.ownerName && <p className="muted detail-owner">Recept: {recipe.ownerName}</p>}

            <dl className="stat-tiles">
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
                {!shared && (
                  <>
                    <button type="button" disabled={locked} onClick={() => setPlanning(true)}>
                      <Icon name="calendar" size={22} />U jelovnik
                    </button>
                    <button
                      type="button"
                      disabled={waitingForLink || sharingBusy}
                      onClick={() => void share(recipe.title)}
                    >
                      <Icon name="share" size={22} />
                      Podeli
                    </button>
                  </>
                )}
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

            {sharing?.active && !simple && (
              <div className="share-active">
                <p>Recept je podeljen linkom koji se otvara i bez naloga, do {shareEnd(sharing.active.expiresAt)}</p>
                {sharing.active.canStop && (
                  <button type="button" disabled={busy || locked} onClick={() => void stopSharing()}>
                    Prekini deljenje
                  </button>
                )}
              </div>
            )}

            {recipe.canEdit && !simple && (
              <div className="actions detail-actions">
                <button type="button" disabled={busy || locked} onClick={onEdit}>
                  Izmeni recept
                </button>
                <button
                  type="button"
                  className="danger"
                  disabled={busy || locked}
                  onClick={() => void askDelete(false)}
                >
                  Obriši recept
                </button>
              </div>
            )}
            {!recipe.canEdit && recipe.canAdminRemove && !simple && (
              <div className="actions detail-actions">
                <button type="button" className="danger" disabled={busy || locked} onClick={() => void askDelete(true)}>
                  Ukloni recept (administrator)
                </button>
              </div>
            )}
            {locked && !shared && (
              <p className="notice offline-note">
                Bez interneta recept možete da čitate i kuvate. Omiljeni, jelovnik, spisak i izmene rade kada se veza
                vrati.
              </p>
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
            {/* Before the lists it explains, worded for both a mouse and a finger. */}
            <p className="muted tick-hint">Kliknite ili dodirnite sastojak ili korak da ga označite kao završen.</p>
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

            {recipe.ingredients.length > 0 && !simple && !shared && (
              <div className="to-shopping">
                <button type="button" disabled={locked || shoppingBusy} onClick={() => void shop(shownServings)}>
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
                      <StepText
                        text={step.instruction}
                        recipeId={recipe.id}
                        title={recipe.title}
                        step={step.position}
                      />
                    </span>
                  </label>
                </li>
              ))}
            </ol>

            {!simple && actions && journal?.(recipe.id, offline)}

            {planning && (
              <DayPicker
                title="U jelovnik za…"
                note={`Dodaje se za ${shownServings} ${servingsLabel(shownServings)}. Broj porcija možete promeniti i u jelovniku.`}
                onPick={(day) => void plan(day, shownServings)}
                onClose={closePlanning}
              />
            )}

            {cooking && (
              <Suspense fallback={null}>
                <CookingMode
                  recipeId={recipe.id}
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

/**
 * A link with less time left than this is replaced by a new one, saved at the tap. Extending waits
 * until the share menu closes and is lost when the phone suspends the app; the recipient must not
 * be left with a link that stops working in a day or two.
 */
const MIN_LEFT_MS = 7 * 24 * 60 * 60 * 1000

/** "17. jan. 2027." */
function shareEnd(expiresAt: number) {
  const date = new Date(expiresAt)
  return `${date.getDate()}. ${MONTHS[date.getMonth()]}. ${date.getFullYear()}.`
}

/** Serbian decimal comma: 0.5 -> "0,5". */
export function formatQuantity(quantity: number) {
  return String(quantity).replace(".", ",")
}
