/** Shown for an address the app does not know and for a recipe that no longer exists. */
export default function NotFound({ onHome }: { onHome: () => void }) {
  return (
    <section className="not-found">
      <figure className="not-found-note">
        <blockquote>
          <p>Ovu stranicu sam negde zaturila, ko zna gde. Dok je ne nađem, skuvaj nešto drugo.</p>
        </blockquote>
        <figcaption>Baka</figcaption>
      </figure>
      <h1>Ova stranica ne postoji.</h1>
      <button type="button" className="primary" onClick={onHome}>
        Otvori kuvar
      </button>
    </section>
  )
}
