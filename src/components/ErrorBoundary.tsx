import { Component, type ReactNode } from "react"

// Without a boundary, one unexpected render error (e.g. an unexpected response shape)
// unmounts the whole app and leaves a blank page.
export default class ErrorBoundary extends Component<
  { children: ReactNode },
  {
    failed: boolean
  }
> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children

    return (
      <main className="auth-shell">
        <h1>BakiniRecepti</h1>
        <div role="alert" className="notice error">
          <p>Došlo je do neočekivane greške. Osvežite stranicu.</p>
          <button type="button" onClick={() => window.location.reload()}>
            Osveži stranicu
          </button>
        </div>
      </main>
    )
  }
}
