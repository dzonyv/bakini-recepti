import { useEffect, useRef, useState } from "react"

type SpeechRecognitionAlternativeLike = {
  transcript: string
}

type SpeechRecognitionResultLike = {
  isFinal: boolean
  0: SpeechRecognitionAlternativeLike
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

type SpeechRecognitionWindow = Window & {
  SpeechRecognition?: SpeechRecognitionConstructor
  webkitSpeechRecognition?: SpeechRecognitionConstructor
}

function speechErrorMessage(error: string) {
  if (error === "not-allowed" || error === "service-not-allowed")
    return "Mikrofon nije dozvoljen. Omogućite pristup mikrofonu u browseru."

  if (error === "no-speech") return "Nismo čuli govor. Pokušajte ponovo."

  return "Prepoznavanje govora trenutno nije dostupno. Tekst možete uneti ručno."
}

export default function useSpeechRecognition(
  onFinalTranscript: (transcript: string) => void,
) {
  const recognition = useRef<SpeechRecognitionInstance | undefined>(undefined)
  const onFinalTranscriptRef = useRef(onFinalTranscript)
  const [supported, setSupported] = useState(false)
  const [listening, setListening] = useState(false)
  const [interimTranscript, setInterimTranscript] = useState("")
  const [error, setError] = useState("")

  onFinalTranscriptRef.current = onFinalTranscript

  useEffect(() => {
    const browserWindow = window as SpeechRecognitionWindow
    const Recognition =
      browserWindow.SpeechRecognition || browserWindow.webkitSpeechRecognition

    if (!Recognition) return

    const instance = new Recognition()
    instance.lang = "sr-RS"
    instance.continuous = true
    instance.interimResults = true
    instance.onstart = () => {
      setListening(true)
      setError("")
    }
    instance.onend = () => {
      setListening(false)
      setInterimTranscript("")
    }
    instance.onerror = (event) => {
      setError(speechErrorMessage(event.error))
    }
    instance.onresult = (event) => {
      let finalTranscript = ""
      let interim = ""

      for (
        let index = event.resultIndex;
        index < event.results.length;
        index += 1
      ) {
        const result = event.results[index]
        if (result.isFinal) finalTranscript += result[0].transcript
        else interim += result[0].transcript
      }

      if (finalTranscript.trim())
        onFinalTranscriptRef.current(finalTranscript.trim())
      setInterimTranscript(interim.trim())
    }

    recognition.current = instance
    setSupported(true)

    return () => {
      instance.abort()
      recognition.current = undefined
    }
  }, [])

  function start() {
    setError("")
    setInterimTranscript("")

    try {
      recognition.current?.start()
    } catch {
      setError(
        "Prepoznavanje govora je već aktivno. Završite diktiranje pa pokušajte ponovo.",
      )
    }
  }

  function stop() {
    recognition.current?.stop()
  }

  return { supported, listening, interimTranscript, error, start, stop }
}
