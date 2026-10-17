import { useMutation, useQuery } from "convex/react"
import { useState } from "react"

import { api } from "../../convex/_generated/api"
import type { Id } from "../../convex/_generated/dataModel"
import { convexErrorMessage } from "../lib/errors"
import { isoDay } from "../lib/week"
import Icon from "./Icon"

const MONTHS = ["jan", "feb", "mar", "apr", "maj", "jun", "jul", "avg", "sep", "okt", "nov", "dec"]

const WEEKDAYS = ["ned", "pon", "uto", "sre", "čet", "pet", "sub"]

/** "pet, 12. okt. 2026." */
function cookedOn(at: number) {
  const date = new Date(at)
  return `${WEEKDAYS[date.getDay()]}, ${date.getDate()}. ${MONTHS[date.getMonth()]}. ${date.getFullYear()}.`
}

/** "1 put", "3 puta", "5 puta". */
function times(count: number) {
  return count % 10 === 1 && count % 100 !== 11 ? `${count} put` : `${count} puta`
}

/** The member's own cooking history and note on a recipe; only they see it. */
export default function RecipeJournal({ recipeId }: { recipeId: string }) {
  const id = recipeId as Id<"recipes">

  const journal = useQuery(api.journal.forRecipe, { recipeId: id })

  const markCooked = useMutation(api.journal.markCooked)

  const removeCooked = useMutation(api.journal.removeCooked)

  const saveNote = useMutation(api.journal.saveNote)

  // The draft starts from the saved note once it arrives; undefined means "not edited yet".
  const [draft, setDraft] = useState<string>()

  const [status, setStatus] = useState("")

  const [error, setError] = useState("")

  const [showAll, setShowAll] = useState(false)

  const [savingNote, setSavingNote] = useState(false)

  const [marking, setMarking] = useState(false)

  async function run(action: () => Promise<unknown>, done?: string) {
    setError("")
    setStatus("")
    try {
      await action()
      if (done) setStatus(done)
    } catch (failure) {
      setError(convexErrorMessage(failure))
    }
  }

  if (journal === undefined) return null

  const note = draft ?? journal.note

  const shown = showAll ? journal.cooked : journal.cooked.slice(0, 3)

  // Entries saved before days were stored count by their local date.
  const today = isoDay(new Date())
  const cookedToday = journal.cooked.find((entry) => (entry.day ?? isoDay(new Date(entry.at))) === today)

  return (
    <section className="journal" aria-labelledby="journal-title">
      <h2 id="journal-title">Moj dnevnik</h2>
      <p className="muted journal-private">Ovo vidite samo vi.</p>

      <div className="journal-cooked">
        <p>
          {journal.cooked.length === 0 ? (
            "Još niste zabeležili da ste ovo skuvali."
          ) : (
            <>
              Skuvano <strong>{times(journal.cooked.length)}</strong>, poslednji put{" "}
              <strong>{cookedOn(journal.cooked[0].at)}</strong>
            </>
          )}
        </p>
        {cookedToday ? (
          // Already recorded: a state, not a button, with a way back for a tap by mistake.
          <div className="journal-today">
            <span role="status">
              <Icon name="check" size={22} />
              Danas skuvano
            </span>
            <button
              type="button"
              className="link-button"
              disabled={marking}
              onClick={() => void run(() => removeCooked({ id: cookedToday.id as Id<"cooked"> }))}
            >
              Poništi
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="journal-mark"
            disabled={marking}
            onClick={() => {
              setMarking(true)
              void run(() => markCooked({ recipeId: id, day: today })).finally(() => setMarking(false))
            }}
          >
            <Icon name="plus" size={22} />
            Zabeleži da sam danas skuvao/la
          </button>
        )}
      </div>
      {journal.cooked.length > 0 && (
        <ul className="journal-dates">
          {shown.map((entry) => (
            <li key={entry.id}>
              {cookedOn(entry.at)}
              <button
                type="button"
                className="icon-button"
                aria-label={`Ukloni zapis od ${cookedOn(entry.at)}`}
                onClick={() => void run(() => removeCooked({ id: entry.id as Id<"cooked"> }))}
              >
                <Icon name="x" size={18} />
              </button>
            </li>
          ))}
          {journal.cooked.length > 3 && (
            <li>
              <button type="button" className="link-button" onClick={() => setShowAll(!showAll)}>
                {showAll ? "Prikaži manje" : `Prikaži sve (${journal.cooked.length})`}
              </button>
            </li>
          )}
        </ul>
      )}

      <label className="journal-note">
        Moja beleška
        <textarea
          rows={3}
          maxLength={2000}
          value={note}
          placeholder="npr. manje soli, peći 10 minuta duže"
          onChange={(event) => setDraft(event.target.value)}
        />
      </label>
      {draft !== undefined && draft !== journal.note && (
        <button
          type="button"
          className="primary"
          disabled={savingNote}
          onClick={() => {
            const sent = draft
            setSavingNote(true)
            void run(async () => {
              await saveNote({ recipeId: id, text: sent })
              // Text typed while saving stays in the field as an unsaved draft.
              setDraft((current) => (current === sent ? undefined : current))
            }, "Beleška je sačuvana.").finally(() => setSavingNote(false))
          }}
        >
          Sačuvaj belešku
        </button>
      )}

      {status && (
        <p role="status" className="muted">
          {status}
        </p>
      )}
      {error && (
        <p role="alert" className="notice error">
          {error}
        </p>
      )}
    </section>
  )
}
