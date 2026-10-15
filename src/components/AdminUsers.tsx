import { useMutation } from "convex/react"
import type { FunctionReturnType } from "convex/server"
import { useState } from "react"

import { api } from "../../convex/_generated/api"
import type { Id } from "../../convex/_generated/dataModel"
import { convexErrorMessage } from "../lib/errors"
import { initials } from "./AccountMenu"

type UserList = FunctionReturnType<typeof api.adminUsers.list>

type Member = UserList["users"][number]

const statusLabels = {
  PENDING: "čeka odobrenje",
  ACTIVE: "aktivan",
  DISABLED: "onemogućen",
}

/** Accounts waiting for approval on top, then all other members with their actions. */
export default function AdminUsers({ result }: { result: UserList | undefined }) {
  const setStatus = useMutation(api.adminUsers.setStatus)

  const promote = useMutation(api.adminUsers.promote)

  const [changing, setChanging] = useState<string>()

  const [error, setError] = useState("")

  async function run(userId: Id<"users">, action: () => Promise<unknown>) {
    setChanging(userId)

    setError("")

    try {
      await action()
    } catch (failure) {
      setError(convexErrorMessage(failure))
    } finally {
      setChanging(undefined)
    }
  }

  if (result === undefined) return <p role="status">Učitavanje korisnika…</p>

  const busy = changing !== undefined

  const pending = result.users.filter((user) => user.status === "PENDING")

  const members = result.users.filter((user) => user.status !== "PENDING")

  const adminLimit = result.activeAdmins >= result.maxActiveAdmins

  function memberActions(user: Member) {
    if (user.isSelf || user.role === "ADMIN")
      return <span className="muted">{user.isSelf ? "Vaš nalog" : "Nalog administratora je zaštićen"}</span>

    return (
      <>
        {user.status === "ACTIVE" && (
          <button
            type="button"
            disabled={busy || adminLimit}
            aria-label={`Postavi za administratora: ${user.displayName}`}
            onClick={() => {
              if (window.confirm(`Postaviti ${user.displayName} za administratora? Ovo se ne može poništiti iz aplikacije.`))
                void run(user.id, () => promote({ userId: user.id }))
            }}
          >
            {adminLimit ? "Admin limit dostignut" : "Postavi za admina"}
          </button>
        )}
        <button
          type="button"
          className={user.status === "ACTIVE" ? "danger" : undefined}
          disabled={busy}
          aria-label={`${user.status === "ACTIVE" ? "Onemogući" : "Aktiviraj"} nalog: ${user.displayName}`}
          onClick={() => {
            const ban = user.status === "ACTIVE"
            if (!ban || window.confirm(`Onemogućiti nalog ${user.displayName}?`))
              void run(user.id, () => setStatus({ userId: user.id, status: ban ? "DISABLED" : "ACTIVE" }))
          }}
        >
          {changing === user.id ? "Čuvanje…" : user.status === "ACTIVE" ? "Onemogući" : "Aktiviraj"}
        </button>
      </>
    )
  }

  return (
    <div className="admin-users">
      {error && (
        <p role="alert" className="notice error">
          {error}
        </p>
      )}

      {pending.length > 0 && (
        <section className="pending-card" aria-labelledby="admin-pending-title">
          <h2 id="admin-pending-title">Čeka odobrenje ({pending.length})</h2>
          {pending.map((user) => (
            <article className="member-row" key={user.id}>
              <span className="account-avatar" aria-hidden="true">
                {initials(user.displayName)}
              </span>
              <div className="member-text">
                <strong>{user.displayName}</strong>
                <span className="muted">{user.email}</span>
              </div>
              <div className="member-actions">
                <button
                  type="button"
                  className="primary"
                  disabled={busy}
                  aria-label={`Odobri nalog: ${user.displayName}`}
                  onClick={() => void run(user.id, () => setStatus({ userId: user.id, status: "ACTIVE" }))}
                >
                  Odobri
                </button>
                <button
                  type="button"
                  disabled={busy}
                  aria-label={`Odbij nalog: ${user.displayName}`}
                  onClick={() => {
                    if (window.confirm(`Odbiti nalog ${user.displayName}?`))
                      void run(user.id, () => setStatus({ userId: user.id, status: "DISABLED" }))
                  }}
                >
                  Odbij
                </button>
              </div>
            </article>
          ))}
        </section>
      )}

      <section className="panel member-list" aria-labelledby="admin-members-title">
        <h2 id="admin-members-title">Članovi</h2>
        <p className="muted">
          Aktivni administratori: {result.activeAdmins}/{result.maxActiveAdmins}
        </p>
        {members.length === 0 ? (
          <p>Još nema drugih članova.</p>
        ) : (
          members.map((user) => (
            <article className={user.status === "DISABLED" ? "member-row is-disabled" : "member-row"} key={user.id}>
              <span className="account-avatar" aria-hidden="true">
                {initials(user.displayName)}
              </span>
              <div className="member-text">
                <strong>{user.displayName}</strong>
                <span className="muted">
                  {user.role === "ADMIN" ? "Administrator" : "Član"} · {user.isSelf ? "vi" : statusLabels[user.status]}
                </span>
                <span className="muted member-email">{user.email}</span>
              </div>
              <div className="member-actions">{memberActions(user)}</div>
            </article>
          ))
        )}
      </section>
    </div>
  )
}
