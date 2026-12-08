import { ConvexError } from "convex/values"
import { Component, type ReactNode } from "react"

import { convexErrorMessage } from "../lib/errors"

// Convex hooks throw query errors during render; this keeps such an error local to one screen.
type Props = {
  children: ReactNode

  resetKey?: string

  /** Shown instead of the error message when the query reports NOT_FOUND. */
  notFound?: ReactNode

  /** Another way out shown beside "Pokušaj ponovo", such as going back to change the request. */
  action?: ReactNode
}

type State = {
  error: unknown

  resetKey?: string
}

export default class QueryBoundary extends Component<Props, State> {
  state: State = { error: undefined }

  static getDerivedStateFromError(error: unknown) {
    return { error: error ?? new Error("Unknown error") }
  }

  static getDerivedStateFromProps(props: Props, state: State) {
    // Navigating elsewhere (a new key) clears an earlier error.
    return props.resetKey === state.resetKey ? null : { error: undefined, resetKey: props.resetKey }
  }

  render() {
    if (this.state.error === undefined) return this.props.children
    if (this.props.notFound !== undefined && isNotFound(this.state.error)) return this.props.notFound

    return (
      <div role="alert" className="notice error">
        <p>{convexErrorMessage(this.state.error)}</p>
        {this.props.action ? (
          <div className="notice-actions">
            {this.props.action}
            <button type="button" onClick={() => this.setState({ error: undefined })}>
              Pokušaj ponovo
            </button>
          </div>
        ) : (
          <button type="button" onClick={() => this.setState({ error: undefined })}>
            Pokušaj ponovo
          </button>
        )}
      </div>
    )
  }
}

function isNotFound(error: unknown) {
  if (!(error instanceof ConvexError)) return false
  const data = error.data as { code?: unknown } | string
  return typeof data === "object" && data !== null && data.code === "NOT_FOUND"
}
