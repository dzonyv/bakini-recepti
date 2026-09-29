import { useEffect, useState } from "react"

import { api } from "../api/client"
import type { AdminUser, Page } from "../api/types"

import Feedback from "./Feedback"

export default function AdminUsers() {
  const currentUser = api.snapshot()
  const [users, setUsers] = useState<AdminUser[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<unknown>()
  const [changing, setChanging] = useState<number>()
  const activeAdmins = users.filter((user) => user.role === "ADMIN" && user.status === "ACTIVE").length

  async function load() {
    setLoading(true)
    setError(undefined)
    try {
      const page = await api.request<Page<AdminUser>>("/admin/users?size=100")
      setUsers(page.content)
    } catch (cause) { setError(cause) } finally { setLoading(false) }
  }
  useEffect(() => { void load() }, [])

  async function update(user: AdminUser, path: "role" | "status", body: object) {
    setChanging(user.id)
    setError(undefined)
    try {
      const updated = await api.request<AdminUser>(`/admin/users/${user.id}/${path}`, { method: "PUT", body: JSON.stringify(body) })
      setUsers((current) => current.map((item) => item.id === updated.id ? updated : item))
    } catch (cause) { setError(cause) } finally { setChanging(undefined) }
  }

  return (
    <section>
      <h1>Administracija</h1>
      <p className="section-intro">Korisnici i pristup porodičnoj zbirci. Aktivni administratori: {activeAdmins}/2.</p>
      {loading ? <p role="status">Učitavanje korisnika…</p> : <div className="panel">
        <h2>Korisnici ({users.length})</h2>
        <div className="admin-users">
          {users.map((user) => {
            const self = user.id === currentUser?.id
            const blocked = changing !== undefined || self
            const canPromote = user.role !== "ADMIN" && user.status === "ACTIVE" && activeAdmins < 2
            return <article className="admin-user" key={user.id}>
              <div>
                <strong>{user.displayName}</strong>
                <span>{user.email} · {user.role === "ADMIN" ? "Administrator" : "Korisnik"} · {user.status === "DISABLED" ? "Banovan" : "Aktivan"}</span>
              </div>
              <div className="admin-user-actions">
                <button disabled={blocked || user.role === "ADMIN" || !canPromote} onClick={() => void update(user, "role", { role: user.role === "ADMIN" ? "USER" : "ADMIN" })}>
                  {self ? "Tvoj nalog" : user.role === "ADMIN" ? "Admin nalog je zaštićen" : activeAdmins >= 2 ? "Admin limit dostignut" : "Postavi za admina"}
                </button>
                {user.role !== "ADMIN" && <button disabled={blocked} onClick={() => void update(user, "status", { status: user.status === "ACTIVE" ? "DISABLED" : "ACTIVE" })}>
                  {changing === user.id ? "Čuvanje…" : user.status === "ACTIVE" ? "Banuj nalog" : "Aktiviraj nalog"}
                </button>}
              </div>
            </article>
          })}
        </div>
      </div>}
      {error !== undefined && <Feedback error={error} retry={() => void load()} />}
    </section>
  )
}