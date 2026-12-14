import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react"

import { formatClock, splitDurations } from "../lib/durations"
import Icon from "./Icon"

type Timer = {
  id: number

  /** Recipe, step and duration: the same duration never runs twice at once. */
  key: string

  /** "Korak 7 · 40 minuta" */
  label: string

  /** The recipe's title, shown smaller under the label. */
  title: string

  seconds: number

  endsAt: number
}

type NewTimer = Omit<Timer, "id" | "endsAt">

type Timers = {
  timers: Timer[]

  now: number

  /** The timer just asked for again, highlighted for a moment instead of starting twice. */
  flashed?: number

  /** Why a timer did not start, shown in the timer panel. */
  notice: string

  start: (timer: NewTimer) => void

  stop: (id: number) => void
}

/** More would no longer fit a phone screen or be easy to follow while cooking. */
export const MAX_TIMERS = 5

const TimersContext = createContext<Timers | undefined>(undefined)

export function useTimers() {
  const timers = useContext(TimersContext)
  if (!timers) throw new Error("useTimers needs a TimerProvider")
  return timers
}

/** Finished timers first, then the one that ends soonest. */
function byUrgency(left: Timer, right: Timer) {
  return left.endsAt - right.endsAt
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

  const [flashed, setFlashed] = useState<number>()

  const [notice, setNotice] = useState("")

  useEffect(() => {
    if (flashed === undefined) return
    const clear = window.setTimeout(() => setFlashed(undefined), 1600)
    return () => window.clearTimeout(clear)
  }, [flashed])

  useEffect(() => {
    if (!notice) return
    const clear = window.setTimeout(() => setNotice(""), 4000)
    return () => window.clearTimeout(clear)
  }, [notice])

  const start = useCallback(
    (timer: NewTimer) => {
      const existing = timers.find((item) => item.key === timer.key)
      if (existing) {
        setFlashed(existing.id)
        return
      }
      if (timers.length >= MAX_TIMERS) {
        setNotice(`Najviše ${MAX_TIMERS} tajmera istovremeno. Uklonite jedan pa pokušajte ponovo.`)
        return
      }
      const startedAt = Date.now()
      setNow(startedAt)
      setNotice("")
      setTimers((old) => [...old, { ...timer, id: nextId.current++, endsAt: startedAt + timer.seconds * 1000 }])
    },
    [timers],
  )

  const stop = useCallback((id: number) => {
    setTimers((old) => old.filter((timer) => timer.id !== id))
  }, [])

  return (
    <TimersContext.Provider value={{ timers, now, flashed, notice, start, stop }}>
      {children}
      <TimerList className="timers-floating" collapsible />
    </TimersContext.Provider>
  )
}

/**
 * The running and finished timers. Floating above the navigation it is one panel that shows the
 * most urgent timer and unfolds to the others; inside the cooking view it lists them all.
 */
export function TimerList({
  className,
  collapsible = false,
}: {
  className: string

  collapsible?: boolean
}) {
  const { timers, now, flashed, notice, stop } = useTimers()

  const [open, setOpen] = useState(false)

  // A timer asked for again unfolds the panel, so the highlighted one is in view.
  useEffect(() => {
    if (flashed !== undefined) setOpen(true)
  }, [flashed])

  // A notice is only set while timers run, so an empty list shows nothing.
  if (timers.length === 0) return null

  const sorted = [...timers].sort(byUrgency)
  const hidden = collapsible && !open ? sorted.length - 1 : 0
  const shown = hidden ? sorted.slice(0, 1) : sorted

  return (
    <div className={`timer-panel ${className}`}>
      {notice && (
        <p role="status" className="timer-notice">
          {notice}
        </p>
      )}
      <ul className="timer-list" aria-label="Tajmeri">
        {shown.map((timer) => {
          const left = (timer.endsAt - now) / 1000
          const done = left <= 0
          const classes = ["timer", done && "is-done", timer.id === flashed && "is-flashed"].filter(Boolean).join(" ")
          return (
            <li key={timer.id} className={classes}>
              <Icon name="clock" size={22} />
              <span className="timer-text">
                <span className="timer-label">{timer.label}</span>
                <span className="timer-title">{timer.title}</span>
              </span>
              {done ? (
                <strong role="alert" className="timer-time">
                  Isteklo!
                </strong>
              ) : (
                <strong role="timer" aria-live="off" className="timer-time">
                  {formatClock(left)}
                </strong>
              )}
              <button
                type="button"
                aria-label={
                  done
                    ? `U redu, ukloni tajmer ${timer.label}, ${timer.title}`
                    : `Zaustavi tajmer ${timer.label}, ${timer.title}`
                }
                onClick={() => stop(timer.id)}
              >
                {done ? <Icon name="check" size={20} /> : <Icon name="x" size={20} />}
              </button>
            </li>
          )
        })}
      </ul>
      {collapsible && sorted.length > 1 && (
        <button type="button" className="timer-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? "Prikaži samo prvi" : `+ još ${hidden} ${hidden === 1 ? "tajmer" : "tajmera"}`}
        </button>
      )}
    </div>
  )
}

/**
 * Step text where every duration ("40 minuta") is a button that starts a timer. While that timer
 * runs, the button shows the time left, and tapping it again highlights the running timer.
 */
export function StepText({
  text,
  recipeId,
  title,
  step,
}: {
  text: string

  /** Keeps apart recipes that share a title; the same timer shows in the recipe and while cooking. */
  recipeId: string

  /** The recipe's title. */
  title: string

  /** The step's number, from 1. */
  step: number
}) {
  const { timers, now, start } = useTimers()

  return (
    <>
      {splitDurations(text).map((part, index) => {
        if (!part.seconds) return <span key={index}>{part.text}</span>
        const key = `${recipeId}|${step}|${index}|${part.seconds}`
        const label = `Korak ${step} · ${part.text}`
        const running = timers.find((timer) => timer.key === key)
        const left = running ? (running.endsAt - now) / 1000 : 0
        const status = running ? (left > 0 ? formatClock(left) : "isteklo") : ""
        return (
          <button
            key={index}
            type="button"
            className={running ? "duration is-running" : "duration"}
            aria-label={running ? `Tajmer ${part.text} već radi: ${status}` : `Pokreni tajmer: ${part.text}`}
            onClick={(event) => {
              // Inside a step's label: start the timer without ticking the step.
              event.preventDefault()
              start({ key, label, title, seconds: part.seconds! })
            }}
          >
            <Icon name="clock" size={18} />
            {part.text}
            {running && (
              <span className="duration-left" aria-hidden="true">
                {status}
              </span>
            )}
          </button>
        )
      })}
    </>
  )
}
