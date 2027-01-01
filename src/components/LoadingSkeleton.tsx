import useDelayedFlag from "../lib/useDelayedFlag"
import Icon from "./Icon"

/** Short loads show nothing; longer ones show a skeleton that matches the final layout. */
export const LOADING_DELAY_MS = 400

function SkeletonCard() {
  return (
    <div className="recipe-card skeleton-card" aria-hidden="true">
      <div className="recipe-photo skeleton" />
      <div className="card-content">
        <div className="skeleton skeleton-line" />
        <div className="skeleton skeleton-line short" />
      </div>
    </div>
  )
}

/** While a screen's code downloads; quiet during short loads like the other indicators. */
export function ScreenLoading() {
  const visible = useDelayedFlag(LOADING_DELAY_MS)

  return (
    <p role="status" className={visible ? "skeleton-fade muted" : "skeleton-hidden"}>
      Učitavanje…
    </p>
  )
}

/** Placeholder recipe cards while the list loads. */
export function RecipeGridSkeleton({ cards = 6 }: { cards?: number }) {
  const visible = useDelayedFlag(LOADING_DELAY_MS)

  return (
    <div role="status" aria-busy="true" className={visible ? "skeleton-fade" : "skeleton-hidden"}>
      <span className="sr-only">Učitavanje recepata…</span>
      <div className="recipe-grid">
        {Array.from({ length: cards }, (_, index) => (
          <SkeletonCard key={index} />
        ))}
      </div>
    </div>
  )
}

/** The app shell while the session and account load, so a refresh does not flash text. */
export default function AppSkeleton() {
  const visible = useDelayedFlag(LOADING_DELAY_MS)

  return (
    <div className="app-shell" role="status" aria-busy="true">
      <span className="sr-only">Učitavanje aplikacije…</span>
      <div className={visible ? "skeleton-fade" : "skeleton-hidden"} aria-hidden="true">
        <header className="app-header">
          <span className="brand">
            <Icon name="leaf" size={25} />
            <span>BakiniRecepti</span>
          </span>
          <div className="skeleton skeleton-avatar desktop-only" />
        </header>
        <div className="app-nav">
          <div className="skeleton skeleton-pill" />
          <div className="skeleton skeleton-pill" />
          <div className="skeleton skeleton-pill" />
          {/* The phone capsule has five places. */}
          <span className="skeleton skeleton-pill mobile-only" />
          <span className="skeleton skeleton-pill mobile-only" />
        </div>
        <main className="app-content">
          <div className="welcome skeleton-welcome">
            <div className="skeleton skeleton-line short" />
            <div className="skeleton skeleton-title" />
          </div>
          <div className="recipe-grid">
            {Array.from({ length: 6 }, (_, index) => (
              <SkeletonCard key={index} />
            ))}
          </div>
        </main>
      </div>
    </div>
  )
}
