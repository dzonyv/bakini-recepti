import React from 'react'
import ReactDOM from 'react-dom/client'
import ErrorBoundary from './components/ErrorBoundary'
import './index.css'

const root = ReactDOM.createRoot(document.getElementById('root')!)

const convexUrl = import.meta.env.VITE_CONVEX_URL
const clerkPublishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY

// The Clerk + Convex version is opt-in while it replaces the Spring Boot backend; each version
// loads lazily so neither bundle carries the other's dependencies.
if (convexUrl && clerkPublishableKey) {
  void import('./convex/ConvexRoot').then(({ default: ConvexRoot }) =>
    root.render(
      <React.StrictMode>
        <ErrorBoundary>
          <ConvexRoot convexUrl={convexUrl} clerkPublishableKey={clerkPublishableKey} />
        </ErrorBoundary>
      </React.StrictMode>,
    ),
  )
} else {
  void import('./App').then(({ default: App }) =>
    root.render(
      <React.StrictMode>
        <ErrorBoundary>
          <App />
        </ErrorBoundary>
      </React.StrictMode>,
    ),
  )
}
