import { useClerk, useUser } from "@clerk/react"
import { useEffect, useRef, useState } from "react"

import signOut from "../lib/signOut"
import Icon from "./Icon"

/** "Nikola Vlačić" -> "NV"; a single name gives one letter. */
export function initials(name: string) {
  const letters = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]!.toLocaleUpperCase("sr-Latn"))
    .join("")
  return letters || "?"
}

/**
 * The signed-in member's avatar (their photo, else initials in the app's colors) opening a
 * menu with the account settings, administration for admins and sign-out. Replaces Clerk's
 * generic avatar button. Wider screens only: phones reach the same actions through "Nalog" in
 * the bottom navigation, so the account is in one place on every device.
 */
export default function AccountMenu({
  name,
  email,
  isAdmin,
  pending = 0,
  onAdmin,
  onAccount,
  onHelp,
  onCookbook,
}: {
  name: string

  email: string

  isAdmin: boolean

  pending?: number

  onAdmin: () => void

  /** Opens the account page with the text size setting. */
  onAccount: () => void

  onHelp: () => void

  /** Opens "Porodični kuvar", the printable booklet of chosen recipes. */
  onCookbook: () => void
}) {
  const clerk = useClerk()

  const { user } = useUser()

  const [open, setOpen] = useState(false)

  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return

    const closeOutside = (event: MouseEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false)
    }

    document.addEventListener("mousedown", closeOutside)

    document.addEventListener("keydown", closeOnEscape)

    return () => {
      document.removeEventListener("mousedown", closeOutside)

      document.removeEventListener("keydown", closeOnEscape)
    }
  }, [open])

  const photo = user?.hasImage ? user.imageUrl : undefined

  return (
    <div className="account desktop-only" ref={root}>
      <span className="greeting">Zdravo, {name}</span>
      <button
        type="button"
        className="account-avatar"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Moj nalog: ${name}`}
        onClick={() => setOpen((value) => !value)}
      >
        {photo ? <img src={photo} alt="" /> : <span aria-hidden="true">{initials(name)}</span>}
        {isAdmin && pending > 0 && <span className="account-dot" aria-hidden="true" />}
      </button>
      {open && (
        <div className="account-menu" role="menu" aria-label="Moj nalog">
          <div className="account-who">
            <strong>{name}</strong>
            <span>{email}</span>
          </div>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false)
              clerk.openUserProfile()
            }}
          >
            <Icon name="user" size={22} />
            Ime, slika i lozinka
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false)
              onAccount()
            }}
          >
            <Icon name="textSize" size={22} />
            Veličina slova
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false)
              onHelp()
            }}
          >
            <Icon name="help" size={22} />
            Pomoć i uputstvo
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false)
              onCookbook()
            }}
          >
            <Icon name="printer" size={22} />
            Porodični kuvar
          </button>
          {isAdmin && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false)
                onAdmin()
              }}
            >
              <Icon name="shield" size={22} />
              Administracija
              {pending > 0 && <span className="nav-badge">{pending}</span>}
            </button>
          )}
          <button type="button" role="menuitem" className="danger" onClick={() => void signOut(clerk)}>
            <Icon name="arrowLeft" size={22} />
            Odjavi se
          </button>
        </div>
      )}
    </div>
  )
}
