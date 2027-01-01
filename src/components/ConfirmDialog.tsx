import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react"

export type ConfirmOptions = {
  title: string

  message?: string

  confirmLabel: string

  cancelLabel?: string

  /** Destructive actions get the red confirm button. */
  danger?: boolean
}

type Confirm = (options: ConfirmOptions) => Promise<boolean>

// Outside the provider (isolated components) the browser's own dialog still asks.
const ConfirmContext = createContext<Confirm>((options) =>
  Promise.resolve(window.confirm([options.title, options.message].filter(Boolean).join("\n\n"))),
)

/** Asks for confirmation in the app's own dialog: `if (await confirm({...})) ...`. */
export function useConfirm() {
  return useContext(ConfirmContext)
}

type Pending = ConfirmOptions & {
  resolve: (confirmed: boolean) => void
}

/**
 * Provides `useConfirm` with a dialog in the app's style instead of `window.confirm`, which on
 * phones shows small English "OK / Cancel" buttons and the site address.
 */
export default function ConfirmProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<Pending>()

  const cancelButton = useRef<HTMLButtonElement>(null)

  const returnFocus = useRef<Element | null>(null)

  const confirm = useCallback<Confirm>(
    (options) =>
      new Promise((resolve) => {
        returnFocus.current = document.activeElement

        setPending((old) => {
          // A newer question replaces an unanswered one, which counts as cancelled.
          old?.resolve(false)

          return { ...options, resolve }
        })
      }),
    [],
  )

  const answer = useCallback(
    (confirmed: boolean) => {
      pending?.resolve(confirmed)

      setPending(undefined)

      if (returnFocus.current instanceof HTMLElement) returnFocus.current.focus()
    },
    [pending],
  )

  useEffect(() => {
    if (!pending) return

    // The safe choice has the focus, so an accidental Enter never deletes anything.
    cancelButton.current?.focus()

    const cancelOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") answer(false)
    }

    document.addEventListener("keydown", cancelOnEscape)

    return () => document.removeEventListener("keydown", cancelOnEscape)
  }, [pending, answer])

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {pending && (
        <div className="dialog-backdrop" onMouseDown={(event) => event.target === event.currentTarget && answer(false)}>
          <section
            className="dialog confirm"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
            aria-describedby={pending.message ? "confirm-message" : undefined}
          >
            <div className="dialog-text">
              <h2 id="confirm-title">{pending.title}</h2>
              {pending.message && <p id="confirm-message">{pending.message}</p>}
            </div>
            <div className="dialog-actions">
              <button
                type="button"
                className={pending.danger ? "danger-solid" : "primary"}
                onClick={() => answer(true)}
              >
                {pending.confirmLabel}
              </button>
              <button ref={cancelButton} type="button" onClick={() => answer(false)}>
                {pending.cancelLabel ?? "Odustani"}
              </button>
            </div>
          </section>
        </div>
      )}
    </ConfirmContext.Provider>
  )
}
