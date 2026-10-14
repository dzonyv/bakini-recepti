import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import ErrorBoundary from './components/ErrorBoundary'
import './index.css'

const convexUrl = import.meta.env.VITE_CONVEX_URL
const clerkPublishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY

ReactDOM.createRoot(document.getElementById('root')!).render(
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
