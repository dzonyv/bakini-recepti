import { useQuery } from "convex/react"
import { useState } from "react"

import { api } from "../../convex/_generated/api"
import AdminCatalog from "./AdminCatalog"
import AdminUsers from "./AdminUsers"

type Tab = "members" | "categories" | "ingredients"

const TABS: {
  value: Tab

  label: string
}[] = [
  { value: "members", label: "Članovi" },
  { value: "categories", label: "Kategorije" },
  { value: "ingredients", label: "Sastojci" },
]

/** Administration screen in three tabs; loaded on demand because only administrators open it. */
export default function AdminScreen() {
  const [tab, setTab] = useState<Tab>("members")

  const users = useQuery(api.adminUsers.list, { status: "ALL" })

  function moveFocus(index: number) {
    const next = TABS[(index + TABS.length) % TABS.length]

    setTab(next.value)

    document.getElementById(`admin-tab-${next.value}`)?.focus()
  }

  return (
    <section className="admin-page">
      <h1>Administracija</h1>
      <div className="admin-tabs" role="tablist" aria-label="Delovi administracije">
        {TABS.map((item, index) => (
          <button
            key={item.value}
            id={`admin-tab-${item.value}`}
            type="button"
            role="tab"
            aria-selected={tab === item.value}
            aria-controls="admin-panel"
            tabIndex={tab === item.value ? 0 : -1}
            onClick={() => setTab(item.value)}
            onKeyDown={(event) => {
              if (event.key === "ArrowRight") moveFocus(index + 1)
              if (event.key === "ArrowLeft") moveFocus(index - 1)
            }}
          >
            {item.label}
            {item.value === "members" && users && users.pending > 0 && (
              <>
                <span className="nav-badge" aria-hidden="true">
                  {users.pending}
                </span>
                <span className="sr-only">, čeka odobrenje: {users.pending}</span>
              </>
            )}
          </button>
        ))}
      </div>
      <div id="admin-panel" role="tabpanel" aria-labelledby={`admin-tab-${tab}`}>
        {tab === "members" && <AdminUsers result={users} />}
        {tab === "categories" && <AdminCatalog part="categories" />}
        {tab === "ingredients" && <AdminCatalog part="ingredients" />}
      </div>
    </section>
  )
}
