import { useClerk, useUser } from "@clerk/react"
import { useEffect, useRef, useState } from "react"

import { applyTextSize, readTextSize, type TextSize } from "../lib/textSize"
import { initials } from "./AccountMenu"
import signOut from "../lib/signOut"
import Icon from "./Icon"

const SIZES: {
  value: TextSize

  label: string
}[] = [
  { value: "normal", label: "Normalna" },
  { value: "large", label: "Veća" },
  { value: "largest", label: "Najveća" },
]

/** Account page: identity, account settings, administration, simple mode, text size and sign-out. */
export default function AccountScreen({
  name,
  email,
  isAdmin,
  pending,
  onAdmin,
  onHelp,
  onCookbook,
  simple,
  onSimpleChange,
  showTextSize = false,
}: {
  name: string

  email: string

  isAdmin: boolean

  pending: number

  onAdmin: () => void

  onHelp: () => void

  /** Opens "Porodični kuvar", the printable booklet of chosen recipes. */
  onCookbook: () => void

  /** Simple mode on this device. */
  simple: boolean

  onSimpleChange: (on: boolean) => void

  /** Opened from "Veličina slova" in the account menu: scroll to that setting, below the fold. */
  showTextSize?: boolean
}) {
  const clerk = useClerk()

  const { user } = useUser()

  const [size, setSize] = useState(readTextSize)

  const photo = user?.hasImage ? user.imageUrl : undefined

  const textSize = useRef<HTMLFieldSetElement>(null)

  useEffect(() => {
    if (!showTextSize) return
    textSize.current?.scrollIntoView({ block: "center" })
    // After the app moves focus to the new screen, continue from the chosen size.
    const frame = requestAnimationFrame(() =>
      textSize.current?.querySelector<HTMLButtonElement>("[aria-pressed=true]")?.focus({ preventScroll: true }),
    )
    return () => cancelAnimationFrame(frame)
  }, [showTextSize])

  return (
    <section className="account-screen">
      <div className="account-identity">
        <span className="account-avatar large" aria-hidden="true">
          {photo ? <img src={photo} alt="" /> : initials(name)}
        </span>
        <div>
          <h1>{name}</h1>
          <span className="muted">{email}</span>
          {isAdmin && <span className="role-pill">Administrator</span>}
        </div>
      </div>

      <div className="settings-list">
        <button type="button" onClick={() => clerk.openUserProfile()}>
          <Icon name="user" size={24} />
          <span>Ime, slika i lozinka</span>
          <Icon name="arrowRight" size={20} />
        </button>
        <button type="button" onClick={onHelp}>
          <Icon name="help" size={24} />
          <span>Pomoć i uputstvo</span>
          <Icon name="arrowRight" size={20} />
        </button>
        <button type="button" onClick={onCookbook}>
          <Icon name="printer" size={24} />
          <span>Porodični kuvar</span>
          <Icon name="arrowRight" size={20} />
        </button>
        {isAdmin && (
          <button type="button" onClick={onAdmin}>
            <Icon name="shield" size={24} />
            <span>Administracija</span>
            {pending > 0 && <span className="nav-badge">{pending} čeka</span>}
            <Icon name="arrowRight" size={20} />
          </button>
        )}
      </div>

      <div className="panel simple-setting">
        <div>
          <h2 id="simple-mode-label">Jednostavan prikaz</h2>
          <p className="muted" id="simple-mode-help">
            Veća dugmad i samo ono najvažnije: recepti, kuvanje i dodavanje recepta. Važi na ovom uređaju.
          </p>
        </div>
        <button
          type="button"
          role="switch"
          className="switch"
          aria-checked={simple}
          aria-labelledby="simple-mode-label"
          aria-describedby="simple-mode-help"
          onClick={() => {
            onSimpleChange(!simple)
            // Turning simple mode on may raise the text size.
            setSize(readTextSize())
          }}
        >
          <span className="switch-knob" aria-hidden="true" />
        </button>
      </div>

      <fieldset className="panel text-size" ref={textSize}>
        <legend>Veličina slova</legend>
        <div className="segmented">
          {SIZES.map((item) => (
            <button
              key={item.value}
              type="button"
              className={`size-${item.value}`}
              aria-pressed={size === item.value}
              onClick={() => {
                setSize(item.value)
                applyTextSize(item.value)
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
        <p className="muted">Važi na ovom uređaju.</p>
      </fieldset>

      <button type="button" className="sign-out" onClick={() => void signOut(clerk)}>
        <Icon name="logout" size={22} />
        Odjavi se
      </button>
    </section>
  )
}
