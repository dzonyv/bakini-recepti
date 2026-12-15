import { useMutation, useQuery } from "convex/react"
import { useEffect, useRef, useState } from "react"

import { api } from "../../../convex/_generated/api"
import type { Id } from "../../../convex/_generated/dataModel"
import { normalize } from "../../../convex/lib/normalize"
import { formatAmount, parseAmount } from "../../lib/amount"
import { formatMinutes } from "../../lib/durations"
import { convexErrorMessage } from "../../lib/errors"
import { prepareImage } from "../../lib/prepareImage"
import { MAX_SERVINGS } from "../../lib/servings"
import { useUploadRecipeImage } from "../../lib/uploadRecipeImage"
import { appendTranscript, speechSupported } from "../../lib/useSpeechRecognition"
import { useConfirm } from "../ConfirmDialog"
import useOnline from "../../lib/useOnline"
import Icon from "../Icon"
import type { RecipeDraft } from "../RecipeVoiceAssistant"
import VoiceInputButton from "../VoiceInputButton"
import SimpleRecipeDraft from "./SimpleRecipeDraft"

type Line = {
  key: number

  ingredientId: Id<"ingredients">

  name: string

  /** As typed or spoken: "500 g", "1/2 kašike", "po ukusu". */
  amount: string

  /** A note from the AI draft ("sitno iseckan"), kept as it is. */
  note: string
}

type Step = {
  key: number

  text: string
}

type Difficulty = "EASY" | "MEDIUM" | "HARD"

const QUESTIONS = ["Naziv", "Vrsta jela", "Sastojci", "Priprema", "Još malo"]

const LAST = QUESTIONS.length

const MAX_SUGGESTIONS = 8

const TIMES: {
  minutes: number

  label: string
}[] = [
  { minutes: 15, label: "15 min" },
  { minutes: 30, label: "30 min" },
  { minutes: 45, label: "45 min" },
  { minutes: 60, label: "1 sat" },
  { minutes: 90, label: "1 i po sat" },
  { minutes: 120, label: "2 sata" },
  { minutes: 180, label: "3 sata" },
]

/**
 * Adding a recipe in simple mode: the member either tells the recipe to the AI assistant or
 * answers one question per screen. An AI draft fills the same questions, so every answer is
 * checked before saving. Saves through the same mutations as the full form.
 */
export default function SimpleRecipeForm({
  onSaved,
  onDirtyChange,
}: {
  onSaved: (id: string) => void

  onDirtyChange?: (dirty: boolean) => void
}) {
  // Saving needs the server; the draft stays on the device until the connection is back.
  const online = useOnline()

  const categories = useQuery(api.categories.list)

  const catalog = useQuery(api.ingredients.list)

  const create = useMutation(api.recipes.create)

  const uploadRecipeImage = useUploadRecipeImage()

  const confirm = useConfirm()

  // "start" asks how to add the recipe; "voice" and "photo" let the AI write it; 1-5 are the questions.
  const [page, setPage] = useState<"start" | "voice" | "photo" | number>("start")

  const [title, setTitle] = useState("")

  const [origin, setOrigin] = useState("")

  const [description, setDescription] = useState("")

  const [categoryId, setCategoryId] = useState("")

  const [lines, setLines] = useState<Line[]>([])

  const [steps, setSteps] = useState<Step[]>([{ key: 0, text: "" }])

  const [servings, setServings] = useState(4)

  const [minutes, setMinutes] = useState(30)

  const [difficulty, setDifficulty] = useState<Difficulty>("EASY")

  const [search, setSearch] = useState("")

  const [imageFile, setImageFile] = useState<File>()

  const [preview, setPreview] = useState<string>()

  const [preparingImage, setPreparingImage] = useState(false)

  const [warnings, setWarnings] = useState<string[]>([])

  const [message, setMessage] = useState("")

  const [busy, setBusy] = useState(false)

  // Set once the recipe is saved; only the photo is then retried.
  const [savedId, setSavedId] = useState<Id<"recipes">>()

  const nextKey = useRef(1)

  const heading = useRef<HTMLHeadingElement>(null)

  const dirty =
    title.trim() !== "" ||
    origin.trim() !== "" ||
    lines.length > 0 ||
    steps.some((step) => step.text.trim() !== "") ||
    imageFile !== undefined

  useEffect(() => {
    onDirtyChange?.(dirty)
  }, [dirty, onDirtyChange])

  // Leaving the form by any route clears the flag.
  useEffect(() => () => onDirtyChange?.(false), [onDirtyChange])

  useEffect(() => {
    if (!imageFile) {
      setPreview(undefined)
      return
    }
    const url = URL.createObjectURL(imageFile)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [imageFile])

  const firstRender = useRef(true)

  useEffect(() => {
    // Each new question starts at the top, and screen readers continue from its heading.
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    document.documentElement.scrollTop = 0
    heading.current?.focus({ preventScroll: true })
  }, [page])

  function go(next: "start" | "voice" | "photo" | number) {
    setMessage("")
    setPage(next)
  }

  async function applyDraft(draft: RecipeDraft) {
    if (
      dirty &&
      !(await confirm({
        title: "Zameniti ono što ste uneli?",
        message: "Zapisani recept će zameniti naziv, sastojke i korake koje ste već uneli.",
        confirmLabel: "Da, zameni",
      }))
    )
      return

    setTitle(draft.title)
    setDescription(draft.description ?? "")
    setCategoryId(draft.categoryId ?? "")
    if (draft.servings !== null) setServings(Math.min(Math.max(draft.servings, 1), MAX_SERVINGS))
    if (draft.prepTimeMinutes !== null) setMinutes(draft.prepTimeMinutes)
    if (draft.difficulty) setDifficulty(draft.difficulty)
    setLines(
      draft.ingredients.map((item) => ({
        key: nextKey.current++,
        ingredientId: item.ingredientId,
        name: item.name,
        amount: formatAmount(item.quantity, item.unit),
        note: item.note ?? "",
      })),
    )
    setSteps(
      draft.steps.length > 0
        ? draft.steps.map((text) => ({ key: nextKey.current++, text }))
        : [{ key: nextKey.current++, text: "" }],
    )
    setWarnings(draft.warnings)
    go(1)
  }

  /** The problem that keeps the member on this question, if any. */
  function problem(question: number): string | undefined {
    if (question === 1 && !title.trim()) return "Upišite kako se jelo zove."
    if (question === 2 && !categoryId) return "Izaberite vrstu jela."
    if (question === 3) {
      if (lines.length === 0) return "Dodajte bar jedan sastojak."
      for (const line of lines) {
        const amount = parseAmount(line.amount)
        if (typeof amount === "string") return `${line.name}: ${amount}`
      }
    }
    if (question === 4 && !steps.some((step) => step.text.trim())) return "Opišite bar jedan korak pripreme."
    return undefined
  }

  function next(question: number) {
    const found = problem(question)
    if (found) {
      setMessage(found)
      return
    }
    if (question < LAST) go(question + 1)
    else void save()
  }

  async function attachPhoto(id: Id<"recipes">) {
    if (!imageFile) return true
    try {
      await uploadRecipeImage(imageFile, id)
      return true
    } catch (failure) {
      setMessage(`Recept je sačuvan, ali fotografija nije. ${convexErrorMessage(failure)}`)
      return false
    }
  }

  async function save() {
    if (busy || preparingImage) return
    setMessage("")
    setBusy(true)
    try {
      let id = savedId
      if (!id) {
        id = await create({
          recipe: {
            title,
            origin,
            description: description.trim() || null,
            categoryId: categoryId as Id<"categories">,
            prepTimeMinutes: minutes,
            servings,
            difficulty,
            imageUrl: null,
            ingredients: lines.map((line) => {
              // Checked on the ingredients question, so every amount reads here.
              const amount = parseAmount(line.amount) as Exclude<ReturnType<typeof parseAmount>, string>
              const note = [amount.note, line.note.trim()].filter(Boolean).join(", ")
              return {
                ingredientId: line.ingredientId,
                quantity: amount.quantity,
                unit: amount.unit,
                note: note || null,
              }
            }),
            steps: steps.map((step) => step.text.trim()).filter(Boolean),
          },
        })
        setSavedId(id)
      }
      if (await attachPhoto(id)) onSaved(id)
    } catch (failure) {
      setMessage(convexErrorMessage(failure))
    } finally {
      setBusy(false)
    }
  }

  const searchKey = normalize(search.trim())

  const suggestions = searchKey
    ? (catalog ?? [])
        .filter(
          (item) => !lines.some((line) => line.ingredientId === item.id) && normalize(item.name).includes(searchKey),
        )
        .slice(0, MAX_SUGGESTIONS)
    : []

  const times = TIMES.some((time) => time.minutes === minutes)
    ? TIMES
    : [...TIMES, { minutes, label: formatMinutes(minutes) }]

  const canListen = speechSupported()

  if (page === "start")
    return (
      <section className="simple-form">
        <h1>Dodaj recept</h1>
        <p className="simple-lead">Kako želite da dodate recept?</p>
        <div className="simple-choices">
          {/* Telling the recipe needs speech recognition; without it the photo comes first. */}
          {canListen && (
            <button type="button" className="simple-choice primary" onClick={() => go("voice")}>
              <Icon name="mic" size={34} />
              Ispričajte recept
              <span className="simple-choice-note">Aplikacija zapiše ono što kažete</span>
            </button>
          )}
          <button
            type="button"
            className={canListen ? "simple-choice" : "simple-choice primary"}
            onClick={() => go("photo")}
          >
            <Icon name="camera" size={32} />
            Fotografišite recept
            <span className="simple-choice-note">Iz sveske, sa kartice ili isečka</span>
          </button>
          <button type="button" className="simple-choice" onClick={() => go(1)}>
            <Icon name="pencil" size={32} />
            Upišite korak po korak
          </button>
        </div>
        <p className="muted">Pre čuvanja vidite sve što je zapisano i možete da ispravite.</p>
      </section>
    )

  if (page === "voice" || page === "photo")
    return (
      <SimpleRecipeDraft
        source={page}
        heading={heading}
        onDraft={(draft) => void applyDraft(draft)}
        onBack={() => go("start")}
      />
    )

  const question = page

  return (
    <section className="simple-form">
      <p className="simple-progress">
        Pitanje {question} od {LAST}
      </p>
      <div className="simple-dots" aria-hidden="true">
        {QUESTIONS.map((label, index) => (
          <span key={label} className={index < question ? "is-done" : undefined} />
        ))}
      </div>

      {question === 1 && warnings.length > 0 && (
        <div className="notice" role="status">
          <p>Recept je zapisan. Proverite svako pitanje, a posebno:</p>
          <ul>
            {warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </div>
      )}

      {question === 1 && (
        <>
          <h1 ref={heading} tabIndex={-1}>
            Kako se jelo zove?
          </h1>
          <label>
            Naziv recepta
            <input maxLength={160} value={title} onChange={(event) => setTitle(event.target.value)} />
          </label>
          <VoiceInputButton
            target="naziv"
            onTranscript={(spoken) => setTitle((old) => appendTranscript(old, spoken))}
          />
          {/* The AI draft never fills this: only the member knows whom the recipe comes from. */}
          <label>
            Od koga je recept (nije obavezno)
            <input
              maxLength={80}
              placeholder="npr. Baka Mila"
              value={origin}
              onChange={(event) => setOrigin(event.target.value)}
            />
          </label>
        </>
      )}

      {question === 2 && (
        <>
          <h1 ref={heading} tabIndex={-1}>
            Koja je vrsta jela?
          </h1>
          {categories === undefined ? (
            <p role="status">Učitavanje…</p>
          ) : (
            <div className="simple-tiles" role="group" aria-label="Vrsta jela">
              {categories.map((category) => (
                <button
                  key={category.id}
                  type="button"
                  className="simple-tile"
                  aria-pressed={categoryId === category.id}
                  onClick={() => {
                    setCategoryId(category.id)
                    setMessage("")
                  }}
                >
                  {categoryId === category.id && <Icon name="check" size={24} />}
                  {category.name}
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {question === 3 && (
        <>
          <h1 ref={heading} tabIndex={-1}>
            Šta vam treba?
          </h1>
          {lines.length > 0 && (
            <ul className="simple-lines">
              {lines.map((line) => (
                <li key={line.key}>
                  <div className="simple-line-head">
                    <strong>{line.name}</strong>
                    <button
                      type="button"
                      className="danger-icon"
                      aria-label={`Ukloni ${line.name}`}
                      onClick={() => setLines((old) => old.filter((item) => item.key !== line.key))}
                    >
                      <Icon name="trash" size={24} />
                    </button>
                  </div>
                  <label>
                    Koliko?<span className="sr-only"> {line.name}</span>
                    <input
                      maxLength={100}
                      value={line.amount}
                      placeholder="npr. 500 g ili po ukusu"
                      onChange={(event) =>
                        setLines((old) =>
                          old.map((item) => (item.key === line.key ? { ...item, amount: event.target.value } : item)),
                        )
                      }
                    />
                  </label>
                  {line.note && <p className="muted">{line.note}</p>}
                </li>
              ))}
            </ul>
          )}
          <div className="panel simple-add-line">
            <label>
              Dodajte sastojak
              <input
                type="search"
                maxLength={100}
                value={search}
                placeholder="npr. brašno"
                onChange={(event) => setSearch(event.target.value)}
              />
            </label>
            <VoiceInputButton target="sastojak" onTranscript={(spoken) => setSearch(spoken.trim().slice(0, 100))} />
            {catalog === undefined && searchKey && <p role="status">Učitavanje sastojaka…</p>}
            {suggestions.length > 0 && (
              <div className="simple-suggestions">
                {suggestions.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    disabled={lines.length >= 200}
                    onClick={() => {
                      setLines((old) => [
                        ...old,
                        { key: nextKey.current++, ingredientId: item.id, name: item.name, amount: "", note: "" },
                      ])
                      setSearch("")
                      setMessage("")
                    }}
                  >
                    <Icon name="plus" size={22} />
                    {item.name}
                  </button>
                ))}
              </div>
            )}
            {catalog !== undefined && searchKey && suggestions.length === 0 && (
              <p className="muted">
                Nema sastojka „{search.trim()}” na spisku. Pokušajte drugom rečju ili zamolite administratora da ga
                doda.
              </p>
            )}
          </div>
        </>
      )}

      {question === 4 && (
        <>
          <h1 ref={heading} tabIndex={-1}>
            Kako se sprema?
          </h1>
          <p className="simple-lead">Opišite korak po korak.</p>
          {steps.map((step, index) => (
            <div className="simple-step" key={step.key}>
              <div className="simple-line-head">
                <label htmlFor={`simple-step-${step.key}`}>Korak {index + 1}</label>
                {steps.length > 1 && (
                  <button
                    type="button"
                    className="danger-icon"
                    aria-label={`Ukloni korak ${index + 1}`}
                    onClick={() => setSteps((old) => old.filter((item) => item.key !== step.key))}
                  >
                    <Icon name="trash" size={24} />
                  </button>
                )}
              </div>
              <textarea
                id={`simple-step-${step.key}`}
                rows={4}
                maxLength={2000}
                value={step.text}
                onChange={(event) =>
                  setSteps((old) =>
                    old.map((item) => (item.key === step.key ? { ...item, text: event.target.value } : item)),
                  )
                }
              />
              <VoiceInputButton
                target={`korak ${index + 1}`}
                onTranscript={(spoken) =>
                  setSteps((old) =>
                    old.map((item) =>
                      item.key === step.key ? { ...item, text: appendTranscript(item.text, spoken) } : item,
                    ),
                  )
                }
              />
            </div>
          ))}
          <button
            type="button"
            className="simple-add"
            disabled={steps.length >= 100}
            onClick={() => setSteps((old) => [...old, { key: nextKey.current++, text: "" }])}
          >
            <Icon name="plus" size={24} />
            Dodaj još jedan korak
          </button>
        </>
      )}

      {question === 5 && (
        <>
          <h1 ref={heading} tabIndex={-1}>
            Još malo
          </h1>
          <div className="simple-field">
            <p className="simple-label" id="simple-servings">
              Za koliko osoba?
            </p>
            <div className="servings-stepper simple-stepper" role="group" aria-labelledby="simple-servings">
              <button
                type="button"
                aria-label="Jedna osoba manje"
                disabled={servings <= 1}
                onClick={() => setServings((value) => Math.max(1, value - 1))}
              >
                <Icon name="minus" size={26} />
              </button>
              <output aria-live="polite">{servings}</output>
              <button
                type="button"
                aria-label="Jedna osoba više"
                disabled={servings >= MAX_SERVINGS}
                onClick={() => setServings((value) => Math.min(MAX_SERVINGS, value + 1))}
              >
                <Icon name="plus" size={26} />
              </button>
            </div>
          </div>
          <div className="simple-field">
            <p className="simple-label" id="simple-time">
              Koliko traje?
            </p>
            <div className="simple-tiles small" role="group" aria-labelledby="simple-time">
              {times.map((time) => (
                <button
                  key={time.minutes}
                  type="button"
                  className="simple-tile"
                  aria-pressed={minutes === time.minutes}
                  onClick={() => setMinutes(time.minutes)}
                >
                  {time.label}
                </button>
              ))}
            </div>
          </div>
          <div className="simple-field">
            <p className="simple-label">Fotografija (nije obavezna)</p>
            {preview && <img className="simple-preview" src={preview} alt="Izabrana fotografija" />}
            <label className="simple-photo">
              <Icon name="camera" size={30} />
              <span aria-hidden="true">{preview ? "Promeni fotografiju" : "Dodaj fotografiju"}</span>
              <span className="sr-only">Izaberite fotografiju jela</span>
              <input
                type="file"
                className="sr-only"
                accept="image/jpeg,image/png,image/webp"
                disabled={preparingImage || savedId !== undefined}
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
                }}
              />
            </label>
            {preparingImage && <p role="status">Priprema fotografije…</p>}
          </div>
        </>
      )}

      {message && (
        <div role="alert" className="notice error">
          <p>{message}</p>
          {savedId && (
            <button type="button" onClick={() => onSaved(savedId)}>
              Nastavi bez fotografije
            </button>
          )}
        </div>
      )}

      <div className="simple-wizard-nav">
        <button
          type="button"
          disabled={busy || savedId !== undefined}
          onClick={() => go(question === 1 ? "start" : question - 1)}
        >
          <Icon name="arrowLeft" size={24} />
          Nazad
        </button>
        <button
          type="button"
          className="primary"
          disabled={busy || preparingImage || (question === LAST && !online)}
          onClick={() => next(question)}
        >
          {question < LAST ? (
            <>
              Dalje
              <Icon name="arrowRight" size={24} />
            </>
          ) : busy ? (
            "Čuvanje…"
          ) : savedId ? (
            "Pokušaj ponovo"
          ) : (
            <>
              <Icon name="check" size={24} />
              Sačuvaj recept
            </>
          )}
        </button>
      </div>
    </section>
  )
}
