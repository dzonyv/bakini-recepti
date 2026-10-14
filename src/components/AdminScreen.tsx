import AdminCatalog from "./AdminCatalog"
import AdminUsers from "./AdminUsers"

/** Administration screen; loaded on demand because only administrators open it. */
export default function AdminScreen() {
  return (
    <section>
      <h1>Administracija</h1>
      <AdminUsers />
      <AdminCatalog />
    </section>
  )
}
