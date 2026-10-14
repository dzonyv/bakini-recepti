import { useMutation, useQuery } from "convex/react"
import { useState } from "react"

import { api } from "../../convex/_generated/api"
import type { Id } from "../../convex/_generated/dataModel"
import { convexErrorMessage } from "../lib/errors"

type Filter = "ALL" | "PENDING" | "ACTIVE" | "DISABLED"

const statusLabels = {
  PENDING: "Čeka odobrenje",
  ACTIVE: "Aktivan",
  DISABLED: "Onemogućen",
}

export default function AdminUsers() {
  const [filter, setFilter] = useState<Filter>("ALL")

  const result = useQuery(api.adminUsers.list, { status: filter })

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

  return (
    <section className="panel" aria-labelledby="admin-users-title">
      <h2 id="admin-users-title">Korisnici</h2>
      {result && (
        <p className="muted">
          Aktivni administratori: {result.activeAdmins}/{result.maxActiveAdmins}
          {result.pending > 0 && ` · Čeka odobrenje: ${result.pending}`}
        </p>
      )}
      <label>
        Prikaži naloge
        <select
          value={filter}
          onChange={(event) => setFilter(event.target.value as Filter)}
        >
          <option value="ALL">Svi</option>
          <option value="PENDING">Čekaju odobrenje</option>
          <option value="ACTIVE">Aktivni</option>
          <option value="DISABLED">Onemogućeni</option>
        </select>
      </label>
      {error && (
        <p role="alert" className="notice error">
          {error}
        </p>
      )}
      {result === undefined ? (
        <p role="status">Učitavanje korisnika…</p>
      ) : result.users.length === 0 ? (
        <p>Nema naloga za izabrani filter.</p>
      ) : (
        <div className="admin-users">
          {result.users.map((user) => {
            const busy = changing !== undefined
            const protectedAccount = user.isSelf || user.role === "ADMIN"
            return (
              <article className="admin-user" key={user.id}>
                <div>
                  <strong>{user.displayName}</strong>
                  <span>
                    {user.email} · {user.role === "ADMIN" ? "Administrator" : "Član"} ·{" "}
                    {statusLabels[user.status]}
                  </span>
                </div>
                <div className="admin-user-actions">
                  {protectedAccount ? (
                    <span className="muted">
                      {user.isSelf ? "Vaš nalog" : "Nalog administratora je zaštićen"}
                    </span>
                  ) : user.status === "PENDING" ? (
                    <>
                      <button
                        type="button"
                        className="primary"
                        disabled={busy}
                        aria-label={`Odobri nalog: ${user.displayName}`}
                        onClick={() =>
                          void run(user.id, () => setStatus({ userId: user.id, status: "ACTIVE" }))
                        }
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
                    </>
                  ) : (
                    <>
                      {user.status === "ACTIVE" && (
                        <button
                          type="button"
                          disabled={busy || result.activeAdmins >= result.maxActiveAdmins}
                          aria-label={`Postavi za administratora: ${user.displayName}`}
                          onClick={() => {
                            if (window.confirm(`Postaviti ${user.displayName} za administratora? Ovo se ne može poništiti iz aplikacije.`))
                              void run(user.id, () => promote({ userId: user.id }))
                          }}
                        >
                          {result.activeAdmins >= result.maxActiveAdmins
                            ? "Admin limit dostignut"
                            : "Postavi za admina"}
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busy}
                        aria-label={`${user.status === "ACTIVE" ? "Onemogući" : "Aktiviraj"} nalog: ${user.displayName}`}
                        onClick={() => {
                          const ban = user.status === "ACTIVE"
                          if (!ban || window.confirm(`Onemogućiti nalog ${user.displayName}?`))
                            void run(user.id, () =>
                              setStatus({ userId: user.id, status: ban ? "DISABLED" : "ACTIVE" }),
                            )
                        }}
                      >
                        {changing === user.id
                          ? "Čuvanje…"
                          : user.status === "ACTIVE"
                            ? "Onemogući"
                            : "Aktiviraj"}
                      </button>
                    </>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
