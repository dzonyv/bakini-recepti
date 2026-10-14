import { useEffect, useRef, useState, type FormEvent } from "react"

import { api, ApiError } from "../api/client"

import type {
  Category,
  Difficulty,
  Ingredient,
  Page,
  RecipeDetail,
  RecipeInput,
  RecipeDraft,
} from "../api/types"

import useResource from "../hooks/useResource"

import Feedback from "./Feedback"

import VoiceInputButton from "./VoiceInputButton"

import RecipeVoiceAssistant from "./RecipeVoiceAssistant"

import { shrinkImage } from "../lib/shrinkImage"

// Mirrors the backend limit in RecipeImageController/ImageValidator.

const MAX_IMAGE_BYTES = 5_000_000

const TOO_LARGE = "Fajl je prevelik. Izaberite sliku do 5 MB."

// Returns an uploadable file, shrinking large photos first, or an error message.
async function prepareImage(file: File): Promise<File | string> {
  if (file.type !== "image/jpeg" && file.type !== "image/png")
    return "Izaberite JPEG ili PNG sliku."

  if (file.size <= MAX_IMAGE_BYTES) return file

  try {
    return await shrinkImage(file, MAX_IMAGE_BYTES)
  } catch {
    return TOO_LARGE
  }
}

type Step = {
  key: number

  instruction: string
}

const NEW_RECIPE_DRAFT_KEY = "bakini-recepti:new-recipe-draft"

type NewRecipeDraft = {
  // A draft is restored only for the account that wrote it (same browser tab).
  userId: number

  form: {
    title: string

    description: string

    categoryId: string

    prepTimeMinutes: string

    servings: string

    difficulty: Difficulty
  }

  rows: Row[]

  steps: Step[]
}

// Unsaved new recipe text survives an expired session (the signed-in tree unmounts on sign-out). Only recipe content is stored, never tokens; the image file cannot be kept.

function loadNewRecipeDraft(): NewRecipeDraft | undefined {
  try {
    const raw = sessionStorage.getItem(NEW_RECIPE_DRAFT_KEY)

    if (!raw) return undefined

    const draft = JSON.parse(raw) as Partial<NewRecipeDraft>

    if (
      draft.userId !== (api.snapshot()?.id ?? -1) ||
      !draft.form ||
      typeof draft.form.title !== "string" ||
      !Array.isArray(draft.rows) ||
      !Array.isArray(draft.steps) ||
      draft.steps.length === 0 ||
      !draft.rows.every(
        (row) => typeof row?.name === "string" && typeof row.note === "string",
      ) ||
      !draft.steps.every((step) => typeof step?.instruction === "string")
    )
      return undefined

    return draft as NewRecipeDraft
  } catch {
    return undefined
  }
}

export function clearNewRecipeDraft() {
  try {
    sessionStorage.removeItem(NEW_RECIPE_DRAFT_KEY)
  } catch {
    // Storage can be unavailable (private mode); the draft is only a convenience.
  }
}

type Row = {
  key: number

  ingredientId: number

  name: string

  quantity: string

  unit: string

  note: string
}

export default function RecipeForm({
  initial,

  onSaved,

  onCancel,
}: {
  initial?: RecipeDetail

  onSaved: (recipe: RecipeDetail) => void

  onCancel: () => void
}) {
  const categories = useResource<Category[]>("/categories", 0, false)

  const [restored] = useState(() =>
    initial ? undefined : loadNewRecipeDraft(),
  )

  const [form, setForm] = useState(
    restored?.form ?? {
      title: initial?.title || "",

      description: initial?.description || "",

      categoryId: String(initial?.category.id || ""),

      prepTimeMinutes: String(initial?.prepTimeMinutes || 30),

      servings: String(initial?.servings || 4),

      difficulty: initial?.difficulty || "EASY" as Difficulty,
    },
  )

  const [imageFile, setImageFile] = useState<File>()

  const [preparingImage, setPreparingImage] = useState(false)

  const [imagePreview, setImagePreview] = useState<string>()

  const [removeImage, setRemoveImage] = useState(false)

  const [savedRecipe, setSavedRecipe] = useState<RecipeDetail>()

  useEffect(() => {
    if (!imageFile) {
      setImagePreview(undefined)

      return
    }

    const url = URL.createObjectURL(imageFile)

    setImagePreview(url)

    return () => URL.revokeObjectURL(url)
  }, [imageFile])

  const [rows, setRows] = useState<Row[]>(
    restored?.rows ??
      (initial?.ingredients.map((item, key) => ({
        key,

        ingredientId: item.ingredientId,

        name: item.name,

        quantity: item.quantity === null ? "" : String(item.quantity),

        unit: item.unit || "",

        note: item.note || "",
      })) ||
        []),
  )

  const nextKey = useRef(
    Math.max(rows.length, ...rows.map((row) => row.key + 1)),
  )

  const [steps, setSteps] = useState(
    restored?.steps ??
      (initial?.steps.map((item, key) => ({
        key,

        instruction: item.instruction,
      })) || [{ key: 0, instruction: "" }]),
  )

  const nextStep = useRef(
    Math.max(steps.length, ...steps.map((step) => step.key + 1)),
  )

  useEffect(() => {
    if (initial || savedRecipe) return

    try {
      if (hasEnteredContent())
        sessionStorage.setItem(
          NEW_RECIPE_DRAFT_KEY,

          JSON.stringify({
            userId: api.snapshot()?.id ?? -1,
            form,
            rows,
            steps,
          } satisfies NewRecipeDraft),
        )
      else sessionStorage.removeItem(NEW_RECIPE_DRAFT_KEY)
    } catch {
      // Storage can be unavailable; the form keeps working without a saved draft.
    }
  }, [form, rows, steps, initial, savedRecipe])

  const [query, setQuery] = useState("")

  const [search, setSearch] = useState("")

  const [page, setPage] = useState(0)

  const ingredients = useResource<Page<Ingredient>>(
    `/ingredients?${new URLSearchParams({ q: search, page: String(page), size: "20" })}`,

    0,

    false,
  )

  const [busy, setBusy] = useState(false)

  const [error, setError] = useState<unknown>()

  const [validation, setValidation] = useState("")

  const [draftWarnings, setDraftWarnings] = useState<string[]>([])

  const [conflict, setConflict] = useState(false)

  const [latest, setLatest] = useState<RecipeDetail>()

  function field(key: keyof typeof form, value: string) {
    setForm((old) => ({ ...old, [key]: value }))
  }

  function hasEnteredContent() {
    return (
      form.title.trim() !== "" ||
      form.description.trim() !== "" ||
      rows.some((row) => row.name.trim() !== "" || row.note.trim() !== "") ||
      steps.some((step) => step.instruction.trim() !== "")
    )
  }

  function applyDraft(draft: RecipeDraft) {
    if (
      hasEnteredContent() &&
      !window.confirm(
        "AI predlog će zameniti naziv, opis, sastojke i korake koje ste već uneli. Nastaviti?",
      )
    )
      return

    setForm({
      title: draft.title,

      description: draft.description || "",

      categoryId: draft.categoryId === null ? "" : String(draft.categoryId),

      prepTimeMinutes:
        draft.prepTimeMinutes === null ? "" : String(draft.prepTimeMinutes),

      servings: draft.servings === null ? "" : String(draft.servings),

      difficulty: draft.difficulty || "" as Difficulty,
    })

    setRows(
      draft.ingredients.map((ingredient, key) => ({
        key,

        ingredientId: ingredient.ingredientId,

        name: ingredient.name,

        quantity:
          ingredient.quantity === null ? "" : String(ingredient.quantity),

        unit: ingredient.unit || "",

        note: ingredient.note || "",
      })),
    )

    nextKey.current = draft.ingredients.length

    setSteps(
      draft.steps.length
        ? draft.steps.map((instruction, key) => ({ key, instruction }))
        : [{ key: 0, instruction: "" }],
    )

    nextStep.current = Math.max(1, draft.steps.length)

    setValidation("")

    setDraftWarnings(draft.warnings)

    setError(undefined)
  }

  function appendTranscript(value: string, transcript: string) {
    return value.trim() ? value.trimEnd() + " " + transcript : transcript
  }

  function rowField(
    key: number,

    field: "quantity" | "unit" | "note",

    value: string,
  ) {
    setRows((old) =>
      old.map((row) => (row.key === key ? { ...row, [field]: value } : row)),
    )
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (busy || conflict || preparingImage) return

    setValidation("")

    setError(undefined)

    if (
      !form.title.trim() ||
      !form.categoryId ||
      !form.difficulty ||
      !form.prepTimeMinutes ||
      !form.servings ||
      rows.length === 0 ||
      steps.some((step) => !step.instruction.trim())
    ) {
      setValidation(
        "Unesite naziv, najmanje jedan sastojak i tekst svakog koraka.",
      )

      return
    }

    const input: RecipeInput = {
      title: form.title.trim(),

      description: form.description.trim() || null,

      categoryId: Number(form.categoryId),

      prepTimeMinutes: Number(form.prepTimeMinutes),

      servings: Number(form.servings),

      difficulty: form.difficulty,

      imageUrl: initial?.imageUrl || null,

      ingredients: rows.map((row, index) => ({
        ingredientId: row.ingredientId,

        quantity: row.quantity === "" ? null : Number(row.quantity),

        unit: row.unit.trim() || null,

        note: row.note.trim() || null,

        position: index + 1,
      })),

      steps: steps.map((step, index) => ({
        instruction: step.instruction.trim(),

        position: index + 1,
      })),

      ...(initial ? { version: initial.version } : {}),
    }

    setBusy(true)

    try {
      let recipe = savedRecipe

      if (!recipe) {
        recipe = await api.request<RecipeDetail>(
          initial ? `/recipes/${initial.id}` : "/recipes",

          { method: initial ? "PUT" : "POST", body: JSON.stringify(input) },
        )
      } else {
        // The recipe was saved but a later step failed: keep later form edits instead of
        // silently reusing the first save. Image steps change the version, so read it first.
        const current = await api.request<RecipeDetail>(`/recipes/${recipe.id}`)

        recipe = await api.request<RecipeDetail>(`/recipes/${recipe.id}`, {
          method: "PUT",

          body: JSON.stringify({ ...input, version: current.version }),
        })
      }

      setSavedRecipe(recipe)

      if (!initial) clearNewRecipeDraft()

      if (imageFile) {
        const data = new FormData()

        data.append("file", imageFile)

        await api.request(`/recipes/${recipe.id}/image`, {
          method: "POST",

          body: data,
        })

        // Done: a retry must not upload the same image again.
        setImageFile(undefined)

        recipe = await api.request<RecipeDetail>(`/recipes/${recipe.id}`)
      } else if (removeImage) {
        await api.request(`/recipes/${recipe.id}/image`, { method: "DELETE" })

        setRemoveImage(false)

        recipe = await api.request<RecipeDetail>(`/recipes/${recipe.id}`)
      }

      onSaved(recipe)
    } catch (failure) {
      setError(failure)

      if (failure instanceof ApiError && failure.status === 409)
        setConflict(true)
    } finally {
      setBusy(false)
    }
  }

  async function loadLatest() {
    if (!initial) return

    setBusy(true)

    try {
      setLatest(await api.request<RecipeDetail>(`/recipes/${initial.id}`))
    } catch (failure) {
      setError(failure)
    } finally {
      setBusy(false)
    }
  }

  if (latest)
    return (
      <RecipeForm
        key={latest.version}
        initial={latest}
        onSaved={onSaved}
        onCancel={onCancel}
      />
    )

  return (
    <section>
      <h1>{initial ? "Izmeni recept" : "Dodaj recept"}</h1>
      <form className="panel recipe-form" onSubmit={submit}>
        <fieldset disabled={busy}>
          {!initial && <RecipeVoiceAssistant onDraft={applyDraft} />}
          <label>
            Naziv recepta
            <input
              required
              maxLength={160}
              value={form.title}
              onChange={(e) => field("title", e.target.value)}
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
            onTranscript={(transcript) =>
              field(
                "description",

                appendTranscript(form.description, transcript),
              )
            }
          />
          {categories.loading && <p role="status">Učitavanje kategorija…</p>}
          {categories.error !== undefined && (
            <Feedback error={categories.error} retry={categories.reload} />
          )}
          <div className="form-grid">
            <label>
              Kategorija
              <select
                required
                value={form.categoryId}
                onChange={(e) => field("categoryId", e.target.value)}
              >
                <option value="">Izaberite kategoriju</option>
                {initial &&
                  categories.data &&
                  !categories.data.some(
                    (item) => item.id === initial.category.id,
                  ) && (
                    <option value={initial.category.id}>
                      {initial.category.name} (neaktivna, može ostati)
                    </option>
                  )}
                {categories.data?.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Težina
              <select
                required
                value={form.difficulty}
                onChange={(e) => field("difficulty", e.target.value)}
              >
                <option value="">Izaberite težinu</option>
                <option value="EASY">Lako</option>
                <option value="MEDIUM">Srednje</option>
                <option value="HARD">Teško</option>
              </select>
            </label>
            <label>
              Vreme pripreme (min)
              <input
                type="number"
                required
                min={1}
                max={10080}
                value={form.prepTimeMinutes}
                onChange={(e) => field("prepTimeMinutes", e.target.value)}
              />
            </label>
            <label>
              Broj porcija
              <input
                type="number"
                required
                min={1}
                max={1000}
                value={form.servings}
                onChange={(e) => field("servings", e.target.value)}
              />
            </label>
          </div>
          <label>
            Slika recepta (JPEG ili PNG; velike fotografije se automatski
            smanjuju)
            <input
              type="file"
              accept="image/jpeg,image/png"
              disabled={preparingImage}
              onChange={async (event) => {
                const input = event.target

                const file = input.files?.[0]

                if (!file) return

                setPreparingImage(true)

                const prepared = await prepareImage(file)

                setPreparingImage(false)

                if (typeof prepared === "string") {
                  // Reject before any request, so a recipe is never saved with a failing upload.

                  input.value = ""

                  setImageFile(undefined)

                  setValidation(prepared)

                  return
                }

                setValidation("")

                setImageFile(prepared)

                setRemoveImage(false)
              }}
            />
          </label>
          {preparingImage && <p role="status">Priprema slike…</p>}
          {imagePreview && (
            <img
              className="detail-image"
              src={imagePreview}
              alt="Pregled izabrane slike"
            />
          )}
          {!imagePreview && initial?.imageUrl && !removeImage && (
            <div>
              <p>Postojeća slika je sačuvana.</p>
              <button type="button" onClick={() => setRemoveImage(true)}>
                Ukloni sliku posle čuvanja
              </button>
            </div>
          )}
          {savedRecipe && (
            <p role="status">
              Recept je sačuvan. Ako slika nije poslata, pokušajte ponovo bez
              dupliranja recepta ili nastavite bez slike.
            </p>
          )}
          <h2>Sastojci</h2>
          <p className="muted">
            Izaberite sastojke iz kataloga i unesite količine. Redosled u listi
            se čuva.
          </p>
          <div className="search-row">
            <label>
              Pretraga sastojaka
              <input
                maxLength={100}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault()

                    setSearch(query.trim())

                    setPage(0)
                  }
                }}
              />
            </label>
            <button
              type="button"
              onClick={() => {
                setSearch(query.trim())

                setPage(0)
              }}
            >
              Traži sastojke
            </button>
          </div>
          {ingredients.loading && <p role="status">Učitavanje sastojaka…</p>}
          {ingredients.error !== undefined && (
            <Feedback error={ingredients.error} retry={ingredients.reload} />
          )}
          {ingredients.data && (
            <>
              <div className="ingredient-options">
                {ingredients.data.content.map((item) => (
                  <button
                    type="button"
                    key={item.id}
                    disabled={
                      rows.length >= 200 ||
                      rows.some((row) => row.ingredientId === item.id)
                    }
                    onClick={() =>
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
                    }
                  >
                    + {item.name}
                  </button>
                ))}
                {ingredients.data.content.length === 0 && (
                  <p>Nema sastojaka za ovu pretragu.</p>
                )}
              </div>
              <div className="pagination">
                <button
                  type="button"
                  disabled={page === 0}
                  onClick={() => setPage(page - 1)}
                >
                  Prethodni sastojci
                </button>
                <span>
                  {page + 1} / {Math.max(1, ingredients.data.totalPages)}
                </span>
                <button
                  type="button"
                  disabled={ingredients.data.last}
                  onClick={() => setPage(page + 1)}
                >
                  Sledeći sastojci
                </button>
              </div>
            </>
          )}
          {rows.map((row, index) => (
            <div className="ingredient-row" key={row.key}>
              <strong>
                {index + 1}. {row.name}
              </strong>
              <div className="form-grid">
                <label>
                  Količina za {row.name}
                  <input
                    type="number"
                    step="0.001"
                    min="0.001"
                    max="9999999.999"
                    value={row.quantity}
                    onChange={(e) =>
                      rowField(row.key, "quantity", e.target.value)
                    }
                  />
                </label>
                <label>
                  Jedinica za {row.name}
                  <input
                    maxLength={32}
                    placeholder="g, ml, kašika…"
                    value={row.unit}
                    onChange={(e) => rowField(row.key, "unit", e.target.value)}
                  />
                </label>
              </div>
              <label>
                Napomena za {row.name}
                <input
                  maxLength={255}
                  value={row.note}
                  onChange={(e) => rowField(row.key, "note", e.target.value)}
                />
              </label>
              <button
                type="button"
                onClick={() =>
                  setRows((old) => old.filter((item) => item.key !== row.key))
                }
              >
                Ukloni {row.name}
              </button>
            </div>
          ))}
          <h2>Koraci pripreme</h2>
          {steps.map((step, index) => (
            <div className="step-row" key={step.key}>
              <label>
                Korak {index + 1}
                <textarea
                  required
                  rows={3}
                  maxLength={2000}
                  value={step.instruction}
                  onChange={(e) =>
                    setSteps((old) =>
                      old.map((item) =>
                        item.key === step.key
                          ? { ...item, instruction: e.target.value }
                          : item,
                      ),
                    )
                  }
                />
              </label>
              <VoiceInputButton
                target={"korak " + (index + 1)}
                onTranscript={(transcript) =>
                  setSteps((old) =>
                    old.map((item) =>
                      item.key === step.key
                        ? {
                            ...item,

                            instruction: appendTranscript(
                              item.instruction,

                              transcript,
                            ),
                          }
                        : item,
                    ),
                  )
                }
              />
              <button
                type="button"
                disabled={steps.length === 1}
                onClick={() =>
                  setSteps((old) => old.filter((item) => item.key !== step.key))
                }
              >
                Ukloni korak {index + 1}
              </button>
            </div>
          ))}
          <button
            type="button"
            disabled={steps.length >= 100}
            onClick={() =>
              setSteps((old) => [
                ...old,

                { key: nextStep.current++, instruction: "" },
              ])
            }
          >
            + Dodaj korak
          </button>
          {validation && <p role="alert">{validation}</p>}
          {draftWarnings.length > 0 && (
            <div className="notice" role="status">
              <strong>Proverite AI predlog:</strong>
              <ul>
                {draftWarnings.map((warning, index) => (
                  <li key={index}>{warning}</li>
                ))}
              </ul>
            </div>
          )}
          {error !== undefined && <Feedback error={error} />}
          {conflict && (
            <div className="notice">
              <p>
                Vaš unos je sačuvan u formularu, ali recept je u međuvremenu
                izmenjen. Kopirajte izmene koje želite da zadržite pre
                učitavanja.
              </p>
              <button type="button" onClick={() => void loadLatest()}>
                Zameni unos poslednjom verzijom
              </button>
            </div>
          )}
          <div className="actions">
            {savedRecipe && (
              <button type="button" onClick={() => onSaved(savedRecipe)}>
                Nastavi bez slike
              </button>
            )}
            <button
              type="submit"
              className="primary"
              disabled={conflict || !categories.data}
            >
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
