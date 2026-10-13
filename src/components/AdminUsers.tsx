import { useEffect, useState } from "react"

import { api } from "../api/client"

import type { AdminUser, Page } from "../api/types"

import Feedback from "./Feedback"

import AdminCatalog from "./AdminCatalog"

export default function AdminUsers() {
  const currentUser = api.snapshot()

  const [users, setUsers] = useState<AdminUser[]>([])

  const [loading, setLoading] = useState(true)

  const [error, setError] = useState<unknown>()

  const [changing, setChanging] = useState<number>()

  const [activeAdmins, setActiveAdmins] = useState(0)

  const [page, setPage] = useState(0)

  const [totalPages, setTotalPages] = useState(0)

  const [totalUsers, setTotalUsers] = useState(0)

  const [status, setStatus] = useState("ALL")

  async function load() {
    setLoading(true)

    setError(undefined)

    try {
      const [result, stats] = await Promise.all([
        api.request<Page<AdminUser>>(
          `/admin/users?page=${page}&size=20${
            status === "ALL" ? "" : `&status=${status}`
          }`,
        ),

        api.request<{ activeAdministrators: number }>("/admin/users/stats"),
      ])

      setUsers(result.content)

      setTotalPages(result.totalPages)

      setTotalUsers(result.totalElements)

      setActiveAdmins(stats.activeAdministrators)
    } catch (cause) {
      setError(cause)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [page, status])

  async function update(
    user: AdminUser,
    path: "role" | "status",
    body: object,
  ) {
    const action =
      path === "role"
        ? "postavljanje administratora"
        : user.status === "ACTIVE"
          ? "banovanje naloga"
          : "aktivaciju naloga"

    if (!window.confirm(`Potvrdite ${action} za ${user.displayName}.`)) return

    setChanging(user.id)

    setError(undefined)

    try {
      const updated = await api.request<AdminUser>(
        `/admin/users/${user.id}/${path}`,
        { method: "PUT", body: JSON.stringify(body) },
      )

      setUsers((current) =>
        current.map((item) => (item.id === updated.id ? updated : item)),
      )

      await load()
    } catch (cause) {
      setError(cause)
    } finally {
      setChanging(undefined)
    }
  }

  return (
    <section>
      <h1>Administracija</h1>
      <p className="section-intro">
        Korisnici i pristup porodičnoj zbirci. Aktivni administratori:{" "}
        {activeAdmins}/2.
      </p>
      <label>
        Prikaži naloge
        <select
          value={status}
          onChange={(event) => {
            setPage(0)
            setStatus(event.target.value)
          }}
        >
          <option value="ALL">Svi</option>
          <option value="ACTIVE">Aktivni</option>
          <option value="DISABLED">Banovani</option>
        </select>
      </label>
      {loading ? (
        <p role="status">Učitavanje korisnika…</p>
      ) : (
        <div className="panel">
          <h2>Korisnici ({totalUsers})</h2>
          {users.length === 0 && <p>Nema korisnika za izabrani filter.</p>}
          <div className="admin-users">
            {users.map((user) => {
              const self = user.id === currentUser?.id

              const blocked = changing !== undefined || self

              const canPromote =
                user.role !== "ADMIN" &&
                user.status === "ACTIVE" &&
                activeAdmins < 2

              return (
                <article className="admin-user" key={user.id}>
                  <div>
                    <strong>{user.displayName}</strong>
                    <span>
                      {user.email} ·{" "}
                      {user.role === "ADMIN" ? "Administrator" : "Korisnik"} ·{" "}
                      {user.status === "DISABLED" ? "Banovan" : "Aktivan"}
                    </span>
                  </div>
                  <div className="admin-user-actions">
                    <button
                      disabled={blocked || user.role === "ADMIN" || !canPromote}
                      onClick={() =>
                        void update(user, "role", {
                          role: user.role === "ADMIN" ? "USER" : "ADMIN",
                        })
                      }
                    >
                      {self
                        ? "Tvoj nalog"
                        : user.role === "ADMIN"
                          ? "Admin nalog je zaštićen"
                          : activeAdmins >= 2
                            ? "Admin limit dostignut"
                            : "Postavi za admina"}
                    </button>
                    {user.role !== "ADMIN" && (
                      <button
                        disabled={blocked}
                        onClick={() =>
                          void update(user, "status", {
                            status:
                              user.status === "ACTIVE" ? "DISABLED" : "ACTIVE",
                          })
                        }
                      >
                        {changing === user.id
                          ? "Čuvanje…"
                          : user.status === "ACTIVE"
                            ? "Banuj nalog"
                            : "Aktiviraj nalog"}
                      </button>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
          <div className="pagination">
            <button
              disabled={page === 0 || loading}
              onClick={() => setPage(page - 1)}
            >
              Prethodna
            </button>
            <span>
              {page + 1} / {Math.max(1, totalPages)}
            </span>
            <button
              disabled={page + 1 >= totalPages || loading}
              onClick={() => setPage(page + 1)}
            >
              Sledeća
            </button>
          </div>
        </div>
      )}
      {error !== undefined && (
        <Feedback error={error} retry={() => void load()} />
      )}
      <AdminCatalog />
    </section>
  )
}
