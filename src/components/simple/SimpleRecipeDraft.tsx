import { useAction } from "convex/react"
import { useRef, useState, type RefObject } from "react"

import { api } from "../../../convex/_generated/api"
import { convexErrorMessage } from "../../lib/errors"
import { prepareImage } from "../../lib/prepareImage"
import useSpeechRecognition, { appendTranscript } from "../../lib/useSpeechRecognition"
import Icon from "../Icon"
import { MAX_PHOTO_BYTES, type RecipeDraft } from "../RecipeVoiceAssistant"

/**
 * Simple mode's two ways to let the AI write the recipe, each on its own screen: telling it
 * ("voice") or photographing a notebook page ("photo"). Both end in the same editable text and
 * one button that turns it into a draft for the questions.
 */
export default function SimpleRecipeDraft({
  source,
  heading,
  onDraft,
  onBack,
}: {
  source: "voice" | "photo"

  heading: RefObject<HTMLHeadingElement | null>

  onDraft: (draft: RecipeDraft) => void

  onBack: () => void
}) {
  const createDraft = useAction(api.aiDrafts.createDraft)

  const readPhoto = useAction(api.aiDrafts.readPhoto)

  const photoInput = useRef<HTMLInputElement>(null)

  const [text, setText] = useState("")

  const [reading, setReading] = useState(false)

  const [busy, setBusy] = useState(false)

  const [error, setError] = useState("")

  const voice = useSpeechRecognition((spoken) => setText((previous) => appendTranscript(previous, spoken)))

  async function read(file: File) {
    setError("")
    // Re-encoded as JPEG: smaller, upright and without the location phones store in photos.
    const prepared = await prepareImage(file, MAX_PHOTO_BYTES)
    if (typeof prepared === "string") {
      setError(prepared)
      return
    }
    setReading(true)
    try {
      const { text: read } = await readPhoto({ image: await prepared.arrayBuffer() })
      setText(read)
    } catch (failure) {
      setError(convexErrorMessage(failure))
    } finally {
      setReading(false)
    }
  }

  async function write() {
    if (!text.trim() || busy || reading) return
    voice.stop()
    setBusy(true)
    setError("")
    try {
      onDraft(await createDraft({ transcript: text }))
    } catch (failure) {
      setError(convexErrorMessage(failure))
    } finally {
      setBusy(false)
    }
  }

  const hasText = text.trim() !== ""

  return (
    <section className="simple-form">
      <h1 ref={heading} tabIndex={-1}>
        {source === "voice" ? "Ispričajte recept" : "Fotografišite recept"}
      </h1>

      {source === "voice" ? (
        <>
          <p className="simple-lead">
            Dodirnite „Počnite da pričate” i recite kako se jelo zove, šta vam treba i koliko, i kako se sprema.
          </p>
          <button
            type="button"
            className={voice.listening ? "simple-big-action is-listening" : "simple-big-action"}
            aria-pressed={voice.listening}
            disabled={busy}
            onClick={voice.listening ? voice.stop : voice.start}
          >
            <Icon name="mic" size={34} />
            {voice.listening ? "Završite pričanje" : hasText ? "Pričajte dalje" : "Počnite da pričate"}
          </button>
          {voice.listening && (
            <p className="simple-listening" role="status">
              Slušamo… {voice.interimTranscript}
            </p>
          )}
          {voice.error && (
            <p className="notice error" role="alert">
              {voice.error}
            </p>
          )}
        </>
      ) : (
        <>
          <p className="simple-lead">
            Fotografišite stranu iz sveske, karticu ili isečak. Aplikacija pročita tekst, a vi ga proverite.
          </p>
          <button
            type="button"
            className="simple-big-action"
            disabled={reading || busy}
            onClick={() => photoInput.current?.click()}
          >
            <Icon name="camera" size={34} />
            {reading ? "Čitamo fotografiju…" : hasText ? "Druga fotografija" : "Fotografiši recept"}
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
          {reading && (
            <p className="simple-listening" role="status">
              Čitamo tekst sa fotografije, to traje nekoliko sekundi…
            </p>
          )}
        </>
      )}

      {/* The text appears once there is something to check; it can always be corrected by hand. */}
      {(hasText || source === "voice") && (
        <label>
          {source === "voice" ? "Zapisano" : "Pročitano sa fotografije"}
          <textarea
            rows={7}
            maxLength={12000}
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder={source === "voice" ? "Ovde se pojavljuje ono što kažete. Možete i da kucate." : undefined}
          />
        </label>
      )}
      {hasText && source === "photo" && !reading && <p className="muted">Ispravite reči koje su pogrešno pročitane.</p>}

      {error && (
        <p role="alert" className="notice error">
          {error}
        </p>
      )}

      <div className="simple-wizard-nav">
        <button type="button" disabled={busy} onClick={onBack}>
          <Icon name="arrowLeft" size={24} />
          Nazad
        </button>
        {hasText && (
          <button type="button" className="primary" disabled={busy || reading} onClick={() => void write()}>
            {busy ? (
              "Zapisujemo recept…"
            ) : (
              <>
                Zapiši recept
                <Icon name="arrowRight" size={24} />
              </>
            )}
          </button>
        )}
      </div>
      <p className="muted">Posle ovoga vidite recept pitanje po pitanje i možete sve da ispravite pre čuvanja.</p>
    </section>
  )
}
