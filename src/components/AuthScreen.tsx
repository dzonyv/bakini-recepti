import { useState, type FormEvent } from "react"

import { api, ApiError } from "../api/client"

import Feedback from "./Feedback"

import Icon from "./Icon"

export default function AuthScreen() {
  const [mode, setMode] = useState<"login" | "register">("login")

  const [busy, setBusy] = useState(false)

  const [error, setError] = useState<unknown>()

  const [expired] = useState(api.sessionExpired)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (busy) return

    const form = new FormData(event.currentTarget)

    setBusy(true)

    setError(undefined)

    try {
      await api.authenticate(mode, {
        email: String(form.get("email")).trim(),

        password: String(form.get("password")),

        ...(mode === "register"
          ? { displayName: String(form.get("displayName")).trim() }
          : {}),
      })
    } catch (failure) {
      setError(failure)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="auth-shell">
      <div className="brand">
        <Icon name="leaf" size={26} />
        <span>BakiniRecepti</span>
      </div>
      <section className="panel auth-panel">
        <h1>{mode === "login" ? "Dobro došli" : "Napravite nalog"}</h1>
        <p className="muted">
          Sačuvajte svoje recepte i omiljene ukuse na jednom mestu.
        </p>
        {expired && (
          <p role="alert">
            Sesija je istekla. Prijavite se ponovo; započet novi recept biće
            vraćen kada otvorite „Dodaj”.
          </p>
        )}
        <form onSubmit={submit}>
          <fieldset disabled={busy}>
            {mode === "register" && (
              <label>
                Ime
                <input
                  name="displayName"
                  autoComplete="name"
                  required
                  maxLength={120}
                />
              </label>
            )}
            <label>
              Email
              <input
                name="email"
                type="email"
                autoComplete="email"
                required
                maxLength={320}
              />
            </label>
            <label>
              Lozinka
              <input
                name="password"
                type="password"
                autoComplete={
                  mode === "login" ? "current-password" : "new-password"
                }
                required
                minLength={mode === "register" ? 5 : 1}
                maxLength={128}
              />
            </label>
            {mode === "register" && (
              <p className="muted">Najmanje 5 znakova.</p>
            )}
            {error instanceof ApiError && error.status === 401 ? (
              <p role="alert">Email ili lozinka nisu ispravni.</p>
            ) : error instanceof ApiError && error.status === 409 ? (
              <p role="alert">Nalog sa ovom email adresom već postoji.</p>
            ) : (
              error !== undefined && <Feedback error={error} />
            )}
            <button className="primary" type="submit">
              {busy
                ? "Sačekajte…"
                : mode === "login"
                  ? "Prijavi se"
                  : "Registruj se"}
            </button>
            <button
              type="button"
              className="text-button"
              onClick={() => {
                setMode(mode === "login" ? "register" : "login")

                setError(undefined)
              }}
            >
              {mode === "login"
                ? "Nemate nalog? Registrujte se"
                : "Već imate nalog? Prijavite se"}
            </button>
          </fieldset>
        </form>
      </section>
    </main>
  )
}
