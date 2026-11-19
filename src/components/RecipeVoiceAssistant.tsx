import { useAction } from "convex/react"
import type { FunctionReturnType } from "convex/server"
import { useRef, useState } from "react"

import { api } from "../../convex/_generated/api"
import { convexErrorMessage } from "../lib/errors"
import { prepareImage } from "../lib/prepareImage"
import useSpeechRecognition, { appendTranscript } from "../lib/useSpeechRecognition"
import Icon from "./Icon"

export type RecipeDraft = FunctionReturnType<typeof api.aiDrafts.createDraft>

// Below the server limit in convex/lib/aiDraft.ts (MAX_PHOTO_BYTES).
export const MAX_PHOTO_BYTES = 3_000_000

/**
 * Dictate, type or photograph a whole recipe; the AI turns it into a draft that fills the form
 * for review. A photo is first read into the text box, so the member can fix misread words.
 * Nothing is saved until the member saves the form.
 */
export default function RecipeVoiceAssistant({ onDraft }: { onDraft: (draft: RecipeDraft) => void }) {
  const createDraft = useAction(api.aiDrafts.createDraft)

  const readPhoto = useAction(api.aiDrafts.readPhoto)

  const photoInput = useRef<HTMLInputElement>(null)

  const [reading, setReading] = useState(false)

  const [photoRead, setPhotoRead] = useState(false)

  const [transcript, setTranscript] = useState("")

  const [busy, setBusy] = useState(false)

  const [error, setError] = useState("")

  const voice = useSpeechRecognition((spoken) => setTranscript((previous) => appendTranscript(previous, spoken)))

  async function read(file: File) {
    voice.stop()

    setError("")

    setPhotoRead(false)

    // Re-encoded as JPEG: smaller, upright and without the location phones store in photos.
    const prepared = await prepareImage(file, MAX_PHOTO_BYTES)

    if (typeof prepared === "string") {
      setError(prepared)
      return
    }

    setReading(true)

    try {
      const { text } = await readPhoto({ image: await prepared.arrayBuffer() })

      setTranscript((previous) => (previous.trim() ? `${previous.trimEnd()}\n\n${text}` : text))

      setPhotoRead(true)
    } catch (failure) {
      setError(convexErrorMessage(failure))
    } finally {
      setReading(false)
    }
  }

  async function analyze() {
    if (!transcript.trim() || busy || reading) return

    setPhotoRead(false)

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
      <h2 id="voice-assistant-title">Ispričajte ili fotografišite recept</h2>
      <p className="muted">
        Navedite naziv, kategoriju, sastojke sa količinama, broj porcija, vreme i korake. Recept iz sveske ili sa isečka
        možete i fotografisati. AI popunjava formu, a vi sve proverite pre čuvanja.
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
            disabled={reading}
            onClick={voice.listening ? voice.stop : voice.start}
          >
            <Icon name="mic" size={18} />
            {voice.listening ? "Završi diktiranje" : "Diktiraj ceo recept"}
          </button>
        )}
        <button
          type="button"
          className="voice-button"
          disabled={reading || busy}
          onClick={() => photoInput.current?.click()}
        >
          <Icon name="camera" size={18} />
          {reading ? "AI čita fotografiju…" : "Fotografiši recept"}
        </button>
        <input
          ref={photoInput}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          hidden
          aria-label="Fotografija recepta"
          onChange={(event) => {
            const file = event.target.files?.[0]
            // Cleared, so choosing the same photo again still starts a new reading.
            event.target.value = ""
            if (file) void read(file)
          }}
        />
        <button
          type="button"
          className="primary"
          disabled={!transcript.trim() || busy || reading}
          onClick={() => void analyze()}
        >
          {busy ? "AI analizira…" : "Napravi predlog"}
        </button>
      </div>
      {photoRead && (
        <p className="voice-help" role="status">
          Tekst sa fotografije je upisan iznad. Ispravite pogrešno pročitane reči, pa dodirnite „Napravi predlog”.
        </p>
      )}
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
