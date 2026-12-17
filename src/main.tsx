import React from "react"
import ReactDOM from "react-dom/client"
import App from "./App"
import ErrorBoundary from "./components/ErrorBoundary"
import "./index.css"
import registerServiceWorker from "./lib/registerServiceWorker"
import reloadOnStaleChunk from "./lib/reloadOnStaleChunk"
import { repairHash } from "./lib/route"
import { applySimpleModeLink } from "./lib/simpleMode"
import { applyTextSize, readTextSize } from "./lib/textSize"

reloadOnStaleChunk()

// Opens the app and the recipes opened before without the internet (production builds only).
registerServiceWorker()

// Before Clerk loads, because it cannot start from an address with a broken "%".
repairHash()

// A "?prikaz=jednostavan" link sets the mode (and may raise the text size) before it is read.
applySimpleModeLink()

// Before the first render, so the chosen text size never flashes at the default size.
applyTextSize(readTextSize(), false)

const convexUrl = import.meta.env.VITE_CONVEX_URL
const clerkPublishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ErrorBoundary>
      {convexUrl && clerkPublishableKey ? (
        <App convexUrl={convexUrl} clerkPublishableKey={clerkPublishableKey} />
      ) : (
        <main className="auth-shell">
          <h1>BakiniRecepti</h1>
          <p role="alert" className="notice error">
            Nedostaju VITE_CONVEX_URL i VITE_CLERK_PUBLISHABLE_KEY. Uputstvo je u docs/14-convex-migration.md.
          </p>
        </main>
      )}
    </ErrorBoundary>
  </React.StrictMode>,
)
