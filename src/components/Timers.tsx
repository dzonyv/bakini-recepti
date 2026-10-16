import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react"

import { formatClock, splitDurations } from "../lib/durations"
import Icon from "./Icon"

type Timer = {
  id: number

  label: string

  seconds: number

  endsAt: number
}

type Timers = {
  timers: Timer[]

  now: number

  start: (label: string, seconds: number) => void

  stop: (id: number) => void
}

const TimersContext = createContext<Timers | undefined>(undefined)

export function useTimers() {
  const timers = useContext(TimersContext)
  if (!timers) throw new Error("useTimers needs a TimerProvider")
  return timers
}

/** Three short beeps; browsers that block sound before a tap simply stay silent. */
function ring() {
  navigator.vibrate?.([300, 150, 300, 150, 300])
  try {
    const AudioContextClass = window.AudioContext
    if (!AudioContextClass) return
    const audio = new AudioContextClass()
    for (let index = 0; index < 3; index++) {
      const tone = audio.createOscillator()
      const volume = audio.createGain()
      tone.frequency.value = 880
      volume.gain.value = 0.2
      tone.connect(volume).connect(audio.destination)
      tone.start(audio.currentTime + index * 0.45)
      tone.stop(audio.currentTime + index * 0.45 + 0.25)
    }
    window.setTimeout(() => void audio.close(), 2000)
  } catch {
    // No sound available: the vibration and the highlighted timer remain.
  }
}

/**
 * Kitchen timers started from durations in recipe steps. They keep running while the member
 * moves between screens, and count from an end time so a sleeping phone shows the right value
 * when it wakes.
 */
export default function TimerProvider({ children }: { children: ReactNode }) {
  const [timers, setTimers] = useState<Timer[]>([])

  const [now, setNow] = useState(() => Date.now())

  const nextId = useRef(1)

  const rung = useRef(new Set<number>())

  const running = timers.some((timer) => timer.endsAt > now)

  useEffect(() => {
    if (!running) return
    const tick = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(tick)
  }, [running])

  useEffect(() => {
    for (const timer of timers) {
      if (timer.endsAt <= now && !rung.current.has(timer.id)) {
        rung.current.add(timer.id)
        ring()
      }
    }
  }, [timers, now])

  const start = useCallback((label: string, seconds: number) => {
    const startedAt = Date.now()
    setNow(startedAt)
    setTimers((old) => [...old, { id: nextId.current++, label, seconds, endsAt: startedAt + seconds * 1000 }])
  }, [])

  const stop = useCallback((id: number) => {
    setTimers((old) => old.filter((timer) => timer.id !== id))
  }, [])

  return (
    <TimersContext.Provider value={{ timers, now, start, stop }}>
      {children}
      <TimerList className="timers-floating" />
    </TimersContext.Provider>
  )
}

/** The running and finished timers, as a floating stack or inside the cooking view. */
export function TimerList({ className }: { className: string }) {
  const { timers, now, stop } = useTimers()

  if (timers.length === 0) return null

  return (
    <ul className={`timer-list ${className}`} aria-label="Tajmeri">
      {timers.map((timer) => {
        const left = (timer.endsAt - now) / 1000
        const done = left <= 0
        return (
          <li key={timer.id} className={done ? "timer is-done" : "timer"}>
            <Icon name="clock" size={22} />
            <span className="timer-text">
              <span className="timer-label">{timer.label}</span>
              {done ? (
                <strong role="alert">Vreme je isteklo!</strong>
              ) : (
                <strong role="timer" aria-live="off">
                  {formatClock(left)}
                </strong>
              )}
            </span>
            <button
              type="button"
              aria-label={done ? `U redu, ukloni tajmer ${timer.label}` : `Zaustavi tajmer ${timer.label}`}
              onClick={() => stop(timer.id)}
            >
              {done ? <Icon name="check" size={20} /> : <Icon name="x" size={20} />}
            </button>
          </li>
        )
      })}
    </ul>
  )
}

/** Step text where every duration ("40 minuta") is a button that starts a timer. */
export function StepText({
  text,
  label,
}: {
  text: string

  label: string
}) {
  const { start } = useTimers()

  return (
    <>
      {splitDurations(text).map((part, index) =>
        part.seconds ? (
          <button
            key={index}
            type="button"
            className="duration"
            aria-label={`Pokreni tajmer: ${part.text}`}
            onClick={(event) => {
              // Inside a step's label: start the timer without ticking the step.
              event.preventDefault()
              start(`${label} · ${part.text}`, part.seconds!)
            }}
          >
            <Icon name="clock" size={18} />
            {part.text}
          </button>
        ) : (
          <span key={index}>{part.text}</span>
        ),
      )}
    </>
  )
}
