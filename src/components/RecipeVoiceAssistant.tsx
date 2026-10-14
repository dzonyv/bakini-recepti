import { useAction } from "convex/react"
import type { FunctionReturnType } from "convex/server"
import { useState } from "react"

import { api } from "../../convex/_generated/api"
import { convexErrorMessage } from "../lib/errors"
import useSpeechRecognition, { appendTranscript } from "../lib/useSpeechRecognition"
import Icon from "./Icon"

export type RecipeDraft = FunctionReturnType<typeof api.aiDrafts.createDraft>

/**
 * Dictate or type a whole recipe; the AI turns it into a draft that fills the form for review.
 * Nothing is saved until the member saves the form.
 */
export default function RecipeVoiceAssistant({ onDraft }: { onDraft: (draft: RecipeDraft) => void }) {
  const createDraft = useAction(api.aiDrafts.createDraft)

  const [transcript, setTranscript] = useState("")

  const [busy, setBusy] = useState(false)

  const [error, setError] = useState("")

  const voice = useSpeechRecognition((spoken) => setTranscript((previous) => appendTranscript(previous, spoken)))

  async function analyze() {
    if (!transcript.trim() || busy) return

    voice.stop()

    setBusy(true)

    setError("")

    try {
      onDraft(await createDraft({ transcript }))
    } catch (failure) {
      setError(convexErrorMessage(failure))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="voice-assistant" aria-labelledby="voice-assistant-title">
      <p className="eyebrow">AI pomoćnik</p>
      <h2 id="voice-assistant-title">Ispričajte ceo recept</h2>
      <p className="muted">
        Navedite naziv, kategoriju, sastojke sa količinama, broj porcija, vreme i korake. AI
        popunjava formu, a vi sve proverite pre čuvanja.
      </p>
      <label>
        Tekst recepta
        <textarea
          rows={5}
          maxLength={12000}
          value={transcript}
          onChange={(event) => setTranscript(event.target.value)}
          placeholder="Na primer: Posni pasulj je glavno jelo za četiri osobe. Treba nam pola kile pasulja…"
        />
      </label>
      <div className="voice-control">
        {voice.supported && (
          <button
            type="button"
            className={voice.listening ? "voice-button is-listening" : "voice-button"}
            aria-pressed={voice.listening}
            onClick={voice.listening ? voice.stop : voice.start}
          >
            <Icon name="mic" size={18} />
            {voice.listening ? "Završi diktiranje" : "Diktiraj ceo recept"}
          </button>
        )}
        <button type="button" className="primary" disabled={!transcript.trim() || busy} onClick={() => void analyze()}>
          {busy ? "AI analizira…" : "Napravi predlog"}
        </button>
      </div>
      {voice.listening && (
        <p className="voice-help" role="status">
          Slušamo… {voice.interimTranscript}
        </p>
      )}
      {voice.error && (
        <p className="voice-error" role="alert">
          {voice.error}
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
