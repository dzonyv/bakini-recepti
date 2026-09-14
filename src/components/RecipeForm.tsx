import { useRef, useState, type FormEvent } from "react"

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

  const [form, setForm] = useState({
    title: initial?.title || "",
    description: initial?.description || "",
    categoryId: String(initial?.category.id || ""),
    prepTimeMinutes: String(initial?.prepTimeMinutes || 30),
    servings: String(initial?.servings || 4),
    difficulty: initial?.difficulty || "EASY" as Difficulty,
    imageUrl: initial?.imageUrl || "",
  })

  const [rows, setRows] = useState<Row[]>(
    initial?.ingredients.map((item, key) => ({
      key,
      ingredientId: item.ingredientId,
      name: item.name,
      quantity: item.quantity === null ? "" : String(item.quantity),
      unit: item.unit || "",
      note: item.note || "",
    })) || [],
  )

  const nextKey = useRef(rows.length)

  const [steps, setSteps] = useState(
    initial?.steps.map((item, key) => ({
      key,
      instruction: item.instruction,
    })) || [{ key: 0, instruction: "" }],
  )

  const nextStep = useRef(steps.length)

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

  const [conflict, setConflict] = useState(false)

  const [latest, setLatest] = useState<RecipeDetail>()

  function field(key: keyof typeof form, value: string) {
    setForm((old) => ({ ...old, [key]: value }))
  }

  function applyDraft(draft: RecipeDraft) {
    setForm({
      title: draft.title,
      description: draft.description || "",
      categoryId: draft.categoryId === null ? "" : String(draft.categoryId),
      prepTimeMinutes: String(draft.prepTimeMinutes),
      servings: String(draft.servings),
      difficulty: draft.difficulty,
      imageUrl: "",
    })
    setRows(
      draft.ingredients.map((ingredient, key) => ({
        key,
        ingredientId: ingredient.ingredientId,
        name: ingredient.name,
        quantity: ingredient.quantity === null ? "" : String(ingredient.quantity),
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
    if (busy || conflict) return

    setValidation("")
    setError(undefined)

    if (
      !form.title.trim() ||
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
      imageUrl: form.imageUrl.trim() || null,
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
      onSaved(
        await api.request<RecipeDetail>(
          initial ? `/recipes/${initial.id}` : "/recipes",
          { method: initial ? "PUT" : "POST", body: JSON.stringify(input) },
        ),
      )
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
                value={form.difficulty}
                onChange={(e) => field("difficulty", e.target.value)}
              >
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
            Slika (HTTPS adresa, opciono)
            <input
              type="url"
              pattern="https://.*"
              maxLength={2048}
              value={form.imageUrl}
              onChange={(e) => field("imageUrl", e.target.value)}
              placeholder="https://…"
            />
          </label>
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
