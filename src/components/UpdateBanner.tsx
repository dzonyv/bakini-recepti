import Icon from "./Icon"

/** Shown once a newer deploy is live; the only action is reloading into it. */
export default function UpdateBanner() {
  return (
    <div className="update-banner" role="status">
      <span className="update-banner-icon">
        <Icon name="refresh" size={20} />
      </span>
      <p>
        <strong>Nova verzija</strong>{" "}
        <span>je dostupna</span>
      </p>
      <button type="button" className="primary" onClick={() => window.location.reload()}>
        Osveži
      </button>
    </div>
  )
}
