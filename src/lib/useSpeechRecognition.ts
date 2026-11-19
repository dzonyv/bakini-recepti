import { useEffect, useRef, useState } from "react"

type SpeechRecognitionResultLike = {
  isFinal: boolean

  0: {
    transcript: string
  }
}

type SpeechRecognitionEventLike = {
  resultIndex: number

  results: ArrayLike<SpeechRecognitionResultLike>
}

type SpeechRecognitionInstance = {
  lang: string

  continuous: boolean

  interimResults: boolean

  start: () => void

  stop: () => void

  abort: () => void

  onstart: (() => void) | null

  onend: (() => void) | null

  onerror: ((event: { error: string }) => void) | null

  onresult: ((event: SpeechRecognitionEventLike) => void) | null
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance

type SpeechWindow = Window & {
  SpeechRecognition?: SpeechRecognitionConstructor

  webkitSpeechRecognition?: SpeechRecognitionConstructor
}

function recognitionConstructor() {
  const browser = window as SpeechWindow
  return browser.SpeechRecognition ?? browser.webkitSpeechRecognition
}

/** True where the browser can listen; screens offering only speech hide themselves otherwise. */
export function speechSupported() {
  return recognitionConstructor() !== undefined
}

function speechErrorMessage(error: string) {
  if (error === "not-allowed" || error === "service-not-allowed")
    return "Mikrofon nije dozvoljen. Omogućite pristup mikrofonu u browseru."

  if (error === "no-speech") return "Nismo čuli govor. Pokušajte ponovo."

  return "Prepoznavanje govora trenutno nije dostupno. Tekst možete uneti ručno."
}

/**
 * Browser speech recognition in Serbian. The recognizer is created only when dictation starts,
 * so a form with many dictation buttons does not hold a recognizer per field.
 */
export default function useSpeechRecognition(onFinalTranscript: (transcript: string) => void) {
  const recognition = useRef<SpeechRecognitionInstance | undefined>(undefined)

  const onFinal = useRef(onFinalTranscript)

  const [listening, setListening] = useState(false)

  const [interimTranscript, setInterimTranscript] = useState("")

  const [error, setError] = useState("")

  useEffect(() => {
    onFinal.current = onFinalTranscript
  })

  useEffect(() => () => recognition.current?.abort(), [])

  function start() {
    const Recognition = recognitionConstructor()
    if (!Recognition) return

    setError("")

    setInterimTranscript("")

    recognition.current?.abort()

    const instance = new Recognition()
    instance.lang = "sr-RS"
    instance.continuous = true
    instance.interimResults = true
    instance.onstart = () => setListening(true)
    instance.onend = () => {
      setListening(false)
      setInterimTranscript("")
    }
    instance.onerror = (event) => setError(speechErrorMessage(event.error))
    instance.onresult = (event) => {
      const final: string[] = []
      let interim = ""
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index]
        if (result.isFinal) final.push(result[0].transcript.trim())
        else interim += result[0].transcript
      }
      // Separate recognized phrases with a space; browsers do not add one.
      const text = final.filter(Boolean).join(" ")
      if (text) onFinal.current(text)
      setInterimTranscript(interim.trim())
    }
    recognition.current = instance

    try {
      instance.start()
    } catch {
      setError("Prepoznavanje govora je već aktivno. Završite diktiranje pa pokušajte ponovo.")
    }
  }

  function stop() {
    recognition.current?.stop()
  }

  return {
    supported: recognitionConstructor() !== undefined,
    listening,
    interimTranscript,
    error,
    start,
    stop,
  }
}

/** Appends dictated text to what is already written, separated by a space. */
export function appendTranscript(value: string, transcript: string) {
  return value.trim() ? `${value.trimEnd()} ${transcript}` : transcript
}
