import { useMutation, useQuery } from "convex/react"
import type { FunctionReturnType } from "convex/server"
import { ConvexError } from "convex/values"
import { useEffect, useRef, useState, type FormEvent } from "react"

import { api } from "../../convex/_generated/api"
import type { Id } from "../../convex/_generated/dataModel"
import { normalize } from "../../convex/lib/normalize"
import { convexErrorMessage } from "../lib/errors"
import { MAX_SERVINGS } from "../lib/servings"
import { prepareImage } from "../lib/prepareImage"
import { useUploadRecipeImage } from "../lib/uploadRecipeImage"
import { appendTranscript } from "../lib/useSpeechRecognition"
import useOnline from "../lib/useOnline"
import Icon from "./Icon"
import RecipeImage from "./RecipeImage"
import RecipeVoiceAssistant, { type RecipeDraft } from "./RecipeVoiceAssistant"
import VoiceInputButton from "./VoiceInputButton"
import { useConfirm } from "./ConfirmDialog"

export type RecipeDetailData = FunctionReturnType<typeof api.recipes.get>

type Difficulty = "EASY" | "MEDIUM" | "HARD"

type Row = {
  key: number

  ingredientId: Id<"ingredients">

  name: string

  quantity: string

  unit: string

  note: string
}

type Step = {
  key: number

  instruction: string
}

const MAX_SUGGESTIONS = 20

// Before typing only a short row of suggestions, so a growing catalog never becomes a wall of buttons.
const MAX_IDLE_SUGGESTIONS = 10

const DIFFICULTIES: {
  value: Difficulty

  label: string
}[] = [
  { value: "EASY", label: "Lako" },
  { value: "MEDIUM", label: "Srednje" },
  { value: "HARD", label: "Teško" },
]

/** "0,5" and "0.5" both mean half; empty means "no quantity". Returns NaN when invalid. */
export function parseQuantity(value: string): number | null {
  const trimmed = value.trim().replace(",", ".")
  if (!trimmed) return null
  return /^\d+(\.\d{1,3})?$/.test(trimmed) && Number(trimmed) > 0 ? Number(trimmed) : Number.NaN
}

function move<T>(items: T[], index: number, offset: number): T[] {
  const target = index + offset
  if (target < 0 || target >= items.length) return items
  const copy = [...items]
  ;[copy[index], copy[target]] = [copy[target], copy[index]]
  return copy
}

export default function RecipeForm({
  initial,
  routeId,
  onSaved,
  onCancel,
  onReloadLatest,
  onDirtyChange,
}: {
  initial?: RecipeDetailData

  /** The recipe id in the address; an edit form refuses to save another recipe's data. */
  routeId?: string

  onSaved: (id: string) => void

  onCancel: () => void

  /** Replaces the form with the latest saved version after an edit conflict. */
  onReloadLatest?: () => void

  /** Reports whether the form holds changes that are not saved yet. */
  onDirtyChange?: (dirty: boolean) => void
}) {
  // Saving needs the server; the draft stays on the device until the connection is back.
  const online = useOnline()

  const categories = useQuery(api.categories.list)

  const catalog = useQuery(api.ingredients.list)

  const create = useMutation(api.recipes.create)

  const update = useMutation(api.recipes.update)

  const uploadRecipeImage = useUploadRecipeImage()

  const removeRecipeImage = useMutation(api.images.removeRecipeImage)

  const confirm = useConfirm()

  const [imageFile, setImageFile] = useState<File>()

  const [preview, setPreview] = useState<string>()

  const [removeImage, setRemoveImage] = useState(false)

  const [preparingImage, setPreparingImage] = useState(false)

  // Set once the recipe text is saved; a later image failure then retries without duplicating it.
  const [savedId, setSavedId] = useState<Id<"recipes">>()

  // The version this form wrote. A retry builds on it, so an edit made meanwhile in another tab
  // is reported as a conflict instead of being overwritten.
  const [savedVersion, setSavedVersion] = useState(0)

  useEffect(() => {
    if (!imageFile) {
      setPreview(undefined)

      return
    }

    const url = URL.createObjectURL(imageFile)

    setPreview(url)

    return () => URL.revokeObjectURL(url)
  }, [imageFile])

  const [form, setForm] = useState({
    title: initial?.title ?? "",
    origin: initial?.origin ?? "",
    description: initial?.description ?? "",
    categoryId: (initial?.category?.id ?? "") as string,
    prepTimeMinutes: String(initial?.prepTimeMinutes ?? 30),
    servings: String(initial?.servings ?? 4),
    difficulty: (initial?.difficulty ?? "EASY") as Difficulty,
  })

  const [rows, setRows] = useState<Row[]>(
    () =>
      initial?.ingredients.map((item, key) => ({
        key,
        ingredientId: item.ingredientId,
        name: item.name,
        quantity: item.quantity === null ? "" : String(item.quantity),
        unit: item.unit ?? "",
        note: item.note ?? "",
      })) ?? [],
  )

  const [steps, setSteps] = useState<Step[]>(
    () =>
      initial?.steps.map((step, key) => ({
        key,
        instruction: step.instruction,
      })) ?? [{ key: 0, instruction: "" }],
  )

  const nextKey = useRef(1000)

  const [search, setSearch] = useState("")

  const [busy, setBusy] = useState(false)

  const [message, setMessage] = useState("")

  const [conflict, setConflict] = useState(false)

  const [draftWarnings, setDraftWarnings] = useState<string[]>([])

  function hasEnteredContent() {
    return (
      form.title.trim() !== "" ||
      form.description.trim() !== "" ||
      rows.length > 0 ||
      steps.some((step) => step.instruction.trim() !== "")
    )
  }

  /** Fills the form from an AI draft, after confirmation when something is already entered. */
  async function applyDraft(draft: RecipeDraft) {
    if (
      hasEnteredContent() &&
      !(await confirm({
        title: "Zameniti uneto AI predlogom?",
        message: "AI predlog će zameniti naziv, opis, sastojke i korake koje ste već uneli.",
        confirmLabel: "Da, zameni",
      }))
    )
      return

    // The draft never says whom the recipe comes from, so what the member typed there stays.
    setForm((old) => ({
      title: draft.title,
      origin: old.origin,
      description: draft.description ?? "",
      categoryId: draft.categoryId ?? "",
      prepTimeMinutes: draft.prepTimeMinutes === null ? old.prepTimeMinutes : String(draft.prepTimeMinutes),
      servings: draft.servings === null ? old.servings : String(draft.servings),
      difficulty: draft.difficulty ?? old.difficulty,
    }))

    setRows(
      draft.ingredients.map((item) => ({
        key: nextKey.current++,
        ingredientId: item.ingredientId,
        name: item.name,
        quantity: item.quantity === null ? "" : String(item.quantity).replace(".", ","),
        unit: item.unit ?? "",
        note: item.note ?? "",
      })),
    )

    setSteps(draft.steps.map((instruction) => ({ key: nextKey.current++, instruction })))

    setDraftWarnings(draft.warnings)

    setMessage("")
  }

  function field(key: keyof typeof form, value: string) {
    setForm((old) => ({ ...old, [key]: value }))
  }

  function rowField(key: number, name: "quantity" | "unit" | "note", value: string) {
    setRows((old) => old.map((row) => (row.key === key ? { ...row, [name]: value } : row)))
  }

  const searchKey = normalize(search)

  const suggestions = (catalog ?? [])
    .filter(
      (item) =>
        !rows.some((row) => row.ingredientId === item.id) && (!searchKey || normalize(item.name).includes(searchKey)),
    )
    .slice(0, searchKey ? MAX_SUGGESTIONS : MAX_IDLE_SUGGESTIONS)

  const moreInCatalog =
    !searchKey &&
    (catalog ?? []).filter((item) => !rows.some((row) => row.ingredientId === item.id)).length > suggestions.length

  // A category deactivated after the recipe was written stays selectable for that recipe.
  const keptCategory =
    initial?.category && categories && !categories.some((item) => item.id === initial.category!.id)
      ? initial.category
      : undefined

  // Everything the member can change, compared with the state the form opened with.
  const contents = JSON.stringify({
    form,
    rows: rows.map(({ key: _key, ...row }) => row),
    steps: steps.map((step) => step.instruction),
    image: imageFile !== undefined || removeImage,
  })

  const [openedWith] = useState(contents)

  const dirty = contents !== openedWith

  useEffect(() => {
    onDirtyChange?.(dirty)
  }, [dirty, onDirtyChange])

  // Leaving the form by any route clears the flag.
  useEffect(() => () => onDirtyChange?.(false), [onDirtyChange])

  const currentImageUrl = removeImage ? null : (initial?.imageUrl ?? null)

  const hasCurrentImage = Boolean(currentImageUrl)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (busy || conflict || preparingImage) return

    setMessage("")

    if (initial && routeId !== undefined && initial.id !== routeId) {
      setMessage("Ovaj obrazac pripada drugom receptu. Otvorite recept ponovo pa ga izmenite.")

      return
    }

    const quantities = rows.map((row) => parseQuantity(row.quantity))

    if (!form.title.trim() || !form.categoryId || rows.length === 0 || steps.some((step) => !step.instruction.trim())) {
      setMessage("Unesite naziv, kategoriju, najmanje jedan sastojak i tekst svakog koraka.")

      return
    }

    if (quantities.some((quantity) => Number.isNaN(quantity))) {
      setMessage("Količina mora biti pozitivan broj sa najviše tri decimale (npr. 0,5).")

      return
    }

    const recipe = {
      title: form.title,
      // Empty text clears an origin saved before.
      origin: form.origin,
      description: form.description || null,
      categoryId: form.categoryId as Id<"categories">,
      prepTimeMinutes: Number(form.prepTimeMinutes),
      servings: Number(form.servings),
      difficulty: form.difficulty,
      imageUrl: removeImage ? null : (initial?.externalImageUrl ?? null),
      ingredients: rows.map((row, index) => ({
        ingredientId: row.ingredientId,
        quantity: quantities[index],
        unit: row.unit || null,
        note: row.note || null,
      })),
      steps: steps.map((step) => step.instruction),
    }

    setBusy(true)

    try {
      let id = savedId

      if (id) {
        // Retrying after an image failure: save later edits on top of the version this form wrote.
        await update({ id, version: savedVersion, recipe })

        setSavedVersion(savedVersion + 1)
      } else {
        id = initial ? await update({ id: initial.id, version: initial.version, recipe }) : await create({ recipe })

        setSavedId(id)

        // A new recipe starts at version 0; an update raises the version by one.
        setSavedVersion(initial ? initial.version + 1 : 0)
      }

      try {
        if (imageFile) {
          await uploadRecipeImage(imageFile, id)
        } else if (removeImage && initial?.hasUploadedImage) {
          await removeRecipeImage({ recipeId: id })
        }
      } catch (imageError) {
        setMessage(
          `Recept je sačuvan, ali fotografija nije. ${convexErrorMessage(imageError)} Pokušajte ponovo ili nastavite bez fotografije.`,
        )

        return
      }

      onSaved(id)
    } catch (error) {
      if (error instanceof ConvexError && (error.data as { code?: string }).code === "VERSION_CONFLICT")
        setConflict(true)

      setMessage(convexErrorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="form-page">
      <h1>{initial ? "Izmeni recept" : "Dodaj recept"}</h1>
      <form className="panel recipe-form" onSubmit={submit} noValidate>
        <fieldset disabled={busy}>
          {!initial && <RecipeVoiceAssistant onDraft={(draft) => void applyDraft(draft)} />}
          {draftWarnings.length > 0 && (
            <div className="notice" role="status">
              <p>AI predlog je unet u formu. Proverite:</p>
              <ul>
                {draftWarnings.map((warning) => (
                  <li key={warning}>{warning}</li>
                ))}
              </ul>
            </div>
          )}
          <label>
            Naziv recepta
            <input required maxLength={160} value={form.title} onChange={(e) => field("title", e.target.value)} />
          </label>
          <label>
            Od koga je recept (nije obavezno)
            <input
              maxLength={80}
              placeholder="npr. Baka Mila ili Tetka Vesna, Valjevo"
              value={form.origin}
              onChange={(e) => field("origin", e.target.value)}
            />
          </label>
          <label>
            Opis
            <textarea
              rows={3}
              maxLength={2000}
              value={form.description}
              onChange={(e) => field("description", e.target.value)}
            />
          </label>
          <VoiceInputButton
            target="opis"
            onTranscript={(spoken) =>
              setForm((old) => ({ ...old, description: appendTranscript(old.description, spoken) }))
            }
          />
          <label>
            Kategorija
            <select required value={form.categoryId} onChange={(e) => field("categoryId", e.target.value)}>
              <option value="">Izaberite kategoriju</option>
              {keptCategory && <option value={keptCategory.id}>{keptCategory.name} (neaktivna, može ostati)</option>}
              {categories?.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <fieldset className="form-choice">
            <legend>Težina</legend>
            <div className="choice-grid three">
              {DIFFICULTIES.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  aria-pressed={form.difficulty === item.value}
                  onClick={() => field("difficulty", item.value)}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </fieldset>
          <div className="form-grid">
            <label>
              Vreme pripreme (min)
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={10080}
                value={form.prepTimeMinutes}
                onChange={(e) => field("prepTimeMinutes", e.target.value)}
              />
            </label>
            <div className="stepper-field">
              <label htmlFor="recipe-servings">Broj porcija</label>
              <div className="stepper">
                <button
                  type="button"
                  aria-label="Jedna porcija manje"
                  disabled={Number(form.servings) <= 1}
                  onClick={() => field("servings", String(Math.max(1, (Number(form.servings) || 1) - 1)))}
                >
                  <Icon name="minus" size={22} />
                </button>
                <input
                  id="recipe-servings"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={MAX_SERVINGS}
                  value={form.servings}
                  onChange={(e) => field("servings", e.target.value)}
                />
                <button
                  type="button"
                  aria-label="Jedna porcija više"
                  disabled={Number(form.servings) >= MAX_SERVINGS}
                  onClick={() => field("servings", String(Math.min(MAX_SERVINGS, (Number(form.servings) || 0) + 1)))}
                >
                  <Icon name="plus" size={22} />
                </button>
              </div>
            </div>
          </div>

          <h2>Fotografija</h2>
          <div className="photo-tile">
            {preview ? (
              <img src={preview} alt="Pregled izabrane fotografije" />
            ) : (
              currentImageUrl && (
                <RecipeImage imageUrl={currentImageUrl} alt="Trenutna fotografija recepta" className="photo-current" />
              )
            )}
            <label className={preview || hasCurrentImage ? "photo-pick has-photo" : "photo-pick"}>
              <Icon name="camera" size={30} />
              <span aria-hidden="true">{preview || hasCurrentImage ? "Promeni fotografiju" : "Dodaj fotografiju"}</span>
              <span className="sr-only">Izaberite fotografiju (velike se automatski smanjuju)</span>
              <input
                type="file"
                className="sr-only"
                accept="image/jpeg,image/png,image/webp"
                disabled={preparingImage}
                onChange={async (event) => {
                  const input = event.target

                  const file = input.files?.[0]

                  if (!file) return

                  setPreparingImage(true)

                  const prepared = await prepareImage(file)

                  setPreparingImage(false)

                  if (typeof prepared === "string") {
                    input.value = ""

                    setMessage(prepared)

                    return
                  }

                  setMessage("")

                  setImageFile(prepared)

                  setRemoveImage(false)
                }}
              />
            </label>
          </div>
          {preparingImage && <p role="status">Priprema fotografije…</p>}
          {(imageFile || hasCurrentImage) && (
            <button
              type="button"
              className="link-button"
              onClick={() => {
                setImageFile(undefined)

                setRemoveImage(true)
              }}
            >
              Ukloni fotografiju
            </button>
          )}

          <h2>Sastojci</h2>
          <label>
            Pretraga sastojaka
            <input
              maxLength={100}
              value={search}
              placeholder="npr. brašno, šargarepa…"
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          {catalog === undefined ? (
            <p role="status">Učitavanje sastojaka…</p>
          ) : (
            <div className="ingredient-options">
              {suggestions.map((item) => (
                <button
                  type="button"
                  key={item.id}
                  disabled={rows.length >= 200}
                  onClick={() => {
                    setRows((old) => [
                      ...old,
                      {
                        key: nextKey.current++,
                        ingredientId: item.id,
                        name: item.name,
                        quantity: "",
                        unit: "",
                        note: "",
                      },
                    ])
                    setSearch("")
                  }}
                >
                  + {item.name}
                </button>
              ))}
              {suggestions.length === 0 && <p>Nema sastojaka za ovu pretragu.</p>}
              {moreInCatalog && <p className="muted options-hint">Za ostale sastojke počnite da kucate naziv.</p>}
            </div>
          )}
          {rows.map((row, index) => (
            <div className="ingredient-row" key={row.key}>
              <div className="row-head">
                <strong>{row.name}</strong>
                <div className="row-tools">
                  <button
                    type="button"
                    aria-label={`Pomeri ${row.name} gore`}
                    disabled={index === 0}
                    onClick={() => setRows((old) => move(old, index, -1))}
                  >
                    <Icon name="arrowUp" size={20} />
                  </button>
                  <button
                    type="button"
                    aria-label={`Pomeri ${row.name} dole`}
                    disabled={index === rows.length - 1}
                    onClick={() => setRows((old) => move(old, index, 1))}
                  >
                    <Icon name="arrowDown" size={20} />
                  </button>
                  <button
                    type="button"
                    className="danger-icon"
                    aria-label={`Ukloni ${row.name}`}
                    onClick={() => setRows((old) => old.filter((item) => item.key !== row.key))}
                  >
                    <Icon name="trash" size={20} />
                  </button>
                </div>
              </div>
              <div className="ingredient-fields">
                <label>
                  Količina<span className="sr-only"> za {row.name}</span>
                  <input
                    inputMode="decimal"
                    placeholder="npr. 0,5"
                    value={row.quantity}
                    onChange={(e) => rowField(row.key, "quantity", e.target.value)}
                  />
                </label>
                <label>
                  Jedinica<span className="sr-only"> za {row.name}</span>
                  <input
                    maxLength={32}
                    placeholder="g, ml, kašika…"
                    value={row.unit}
                    onChange={(e) => rowField(row.key, "unit", e.target.value)}
                  />
                </label>
                <label className="wide">
                  Napomena<span className="sr-only"> za {row.name}</span>
                  <input
                    maxLength={255}
                    placeholder="npr. sitno iseckan"
                    value={row.note}
                    onChange={(e) => rowField(row.key, "note", e.target.value)}
                  />
                </label>
              </div>
            </div>
          ))}

          <h2>Koraci pripreme</h2>
          {steps.map((step, index) => (
            <div className="step-row" key={step.key}>
              <div className="row-head">
                <span className="step-number" aria-hidden="true">
                  {index + 1}
                </span>
                <label htmlFor={`step-${step.key}`}>Korak {index + 1}</label>
                <div className="row-tools">
                  <button
                    type="button"
                    aria-label={`Pomeri korak ${index + 1} gore`}
                    disabled={index === 0}
                    onClick={() => setSteps((old) => move(old, index, -1))}
                  >
                    <Icon name="arrowUp" size={20} />
                  </button>
                  <button
                    type="button"
                    aria-label={`Pomeri korak ${index + 1} dole`}
                    disabled={index === steps.length - 1}
                    onClick={() => setSteps((old) => move(old, index, 1))}
                  >
                    <Icon name="arrowDown" size={20} />
                  </button>
                  <button
                    type="button"
                    className="danger-icon"
                    aria-label={`Ukloni korak ${index + 1}`}
                    disabled={steps.length === 1}
                    onClick={() => setSteps((old) => old.filter((item) => item.key !== step.key))}
                  >
                    <Icon name="trash" size={20} />
                  </button>
                </div>
              </div>
              <textarea
                id={`step-${step.key}`}
                rows={3}
                maxLength={2000}
                value={step.instruction}
                onChange={(e) =>
                  setSteps((old) =>
                    old.map((item) => (item.key === step.key ? { ...item, instruction: e.target.value } : item)),
                  )
                }
              />
              <VoiceInputButton
                target={`korak ${index + 1}`}
                onTranscript={(spoken) =>
                  setSteps((old) =>
                    old.map((item) =>
                      item.key === step.key
                        ? { ...item, instruction: appendTranscript(item.instruction, spoken) }
                        : item,
                    ),
                  )
                }
              />
            </div>
          ))}
          <button
            type="button"
            className="add-step"
            disabled={steps.length >= 100}
            onClick={() => setSteps((old) => [...old, { key: nextKey.current++, instruction: "" }])}
          >
            <Icon name="plus" size={22} />
            Dodaj korak
          </button>

          {message && (
            <div role="alert" className="notice error">
              <p>{message}</p>
              {savedId && !conflict && (
                <button type="button" onClick={() => onSaved(savedId)}>
                  Nastavi bez fotografije
                </button>
              )}
              {conflict && onReloadLatest && (
                <button type="button" onClick={onReloadLatest}>
                  Učitaj najnoviju verziju (vaše izmene se odbacuju)
                </button>
              )}
            </div>
          )}
          <div className="form-savebar">
            <button type="submit" className="primary" disabled={conflict || !online}>
              {busy ? "Čuvanje…" : "Sačuvaj recept"}
            </button>
            <button type="button" onClick={onCancel}>
              Odustani
            </button>
          </div>
        </fieldset>
      </form>
    </section>
  )
}
