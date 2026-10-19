export const AUTHOR_URL = "https://github.com/dzonyv"

/**
 * Who made the app and which release is running; shown under every screen. With `onVersion` the
 * version opens "Šta je novo".
 */
export default function Footer({ onVersion }: { onVersion?: () => void }) {
  // Release from package.json, set by vite.config.ts; missing in tests and unusual builds.
  const release = import.meta.env.VITE_APP_RELEASE

  return (
    <footer className="app-footer">
      © {new Date().getFullYear()} BakiniRecepti
      {release && (
        <>
          {" · "}
          {onVersion ? (
            <button type="button" className="footer-version" onClick={onVersion}>
              v{release}
              <span className="sr-only">, šta je novo</span>
            </button>
          ) : (
            <>v{release}</>
          )}
        </>
      )}{" "}
      · Razvio{" "}
      <a href={AUTHOR_URL} target="_blank" rel="noopener noreferrer">
        Nikola Vlačić{" "}
        <span className="sr-only">(otvara se u novoj kartici)</span>
      </a>
    </footer>
  )
}
