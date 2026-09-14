import { useState } from "react"

import { api } from "../api/client"
import type { RecipeDraft } from "../api/types"
import useSpeechRecognition from "../hooks/useSpeechRecognition"

import Feedback from "./Feedback"
import Icon from "./Icon"

export default function RecipeVoiceAssistant({
  onDraft,
}: {
  onDraft: (draft: RecipeDraft) => void
}) {
  const [transcript, setTranscript] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>()
  const voice = useSpeechRecognition((spoken) =>
    setTranscript((previous) => (previous.trim() ? previous.trimEnd() + " " + spoken : spoken)),
  )

  async function analyze() {
    if (!transcript.trim() || busy) return

    setBusy(true)
    setError(undefined)

    try {
      onDraft(
        await api.request<RecipeDraft>("/ai/recipe-drafts", {
          method: "POST",
          body: JSON.stringify({ transcript: transcript.trim() }),
        }),
      )
    } catch (failure) {
      setError(failure)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="voice-assistant" aria-labelledby="voice-assistant-title">
      <div>
        <p className="eyebrow">AI pomoćnik</p>
        <h2 id="voice-assistant-title">Ispričajte ceo recept</h2>
        <p className="muted">
          Navedite naziv, kategoriju, sastojke, porcije, vreme i korake. AI će
          napraviti predlog koji možete pregledati i izmeniti pre čuvanja.
        </p>
      </div>
      <label>
        Transkript recepta
        <textarea
          rows={5}
          maxLength={12000}
          value={transcript}
          onChange={(event) => setTranscript(event.target.value)}
          placeholder="Na primer: Posni pasulj je glavno jelo za četiri porcije..."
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
        <button
          type="button"
          className="primary"
          disabled={!transcript.trim() || busy}
          onClick={() => void analyze()}
        >
          {busy ? "AI analizira…" : "Napravi predlog"}
        </button>
      </div>
      {voice.listening && (
        <p className="voice-help" role="status">
          Slušamo… {voice.interimTranscript}
        </p>
      )}
      {!voice.supported && (
        <p className="voice-help" role="status">
          Diktiranje nije podržano u ovom browseru, ali transkript možete uneti ručno.
        </p>
      )}
      {voice.error && <p className="voice-error" role="alert">{voice.error}</p>}
      {error !== undefined && <Feedback error={error} />}
    </section>
  )
}