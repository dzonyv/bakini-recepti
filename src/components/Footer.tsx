/** Release from package.json, set by vite.config.ts; missing in tests and unusual builds. */
const release = import.meta.env.VITE_APP_RELEASE

export const AUTHOR_URL = "https://github.com/dzonyv"

/** Who made the app and which release is running; shown under every screen. */
export default function Footer() {
  return (
    <footer className="app-footer">
      © {new Date().getFullYear()} BakiniRecepti
      {release && <> · v{release}</>} · Razvio{" "}
      <a href={AUTHOR_URL} target="_blank" rel="noopener noreferrer">
        Nikola Vlačić{" "}
        <span className="sr-only">(otvara se u novoj kartici)</span>
      </a>
    </footer>
  )
}
