import Icon from "./Icon"

import useSpeechRecognition from "../hooks/useSpeechRecognition"

export default function VoiceInputButton({
  onTranscript,
  target,
}: {
  onTranscript: (transcript: string) => void
  target: string
}) {
  const voice = useSpeechRecognition(onTranscript)

  if (!voice.supported)
    return (
      <p className="voice-help" role="status">
        Glasovni unos nije podržan u ovom browseru. Tekst možete uneti ručno.
      </p>
    )

  return (
    <div className="voice-control">
      <button
        type="button"
        className={
          voice.listening ? "voice-button is-listening" : "voice-button"
        }
        aria-pressed={voice.listening}
        onClick={voice.listening ? voice.stop : voice.start}
      >
        <Icon name="mic" size={18} />
        {voice.listening ? "Zaustavi diktiranje" : `Diktiraj ${target}`}
      </button>
      {voice.listening && (
        <p className="voice-help" role="status">
          Slušamo… govorite prirodno na srpskom.
          {voice.interimTranscript && ` ${voice.interimTranscript}`}
        </p>
      )}
      {voice.error && (
        <p className="voice-error" role="alert">
          {voice.error}
        </p>
      )}
    </div>
  )
}
