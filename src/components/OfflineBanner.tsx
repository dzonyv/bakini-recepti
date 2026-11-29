import Icon from "./Icon"

/**
 * Says why changes do not work right now. In the app opened without the internet (`restored`),
 * a returning connection offers to reload into the full app.
 */
export default function OfflineBanner({ online, restored = false }: { online: boolean; restored?: boolean }) {
  if (online && !restored) return null

  if (online)
    return (
      <div className="offline-banner is-back" role="status">
        <Icon name="refresh" size={22} />
        <p>
          <strong>Veza je ponovo tu</strong> <span>Osvežite da biste videli sve recepte.</span>
        </p>
        <button type="button" className="primary" onClick={() => window.location.reload()}>
          Osveži
        </button>
      </div>
    )

  return (
    <div className="offline-banner" role="status">
      <Icon name="offline" size={22} />
      <p>
        <strong>Niste povezani na internet</strong>{" "}
        <span>Recepte koje ste ranije otvorili možete da čitate i kuvate. Izmene rade kada se veza vrati.</span>
      </p>
    </div>
  )
}
