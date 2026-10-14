import { Component, type ReactNode } from "react"

import { convexErrorMessage } from "../lib/errors"

// Convex hooks throw query errors during render; this keeps such an error local to one screen.
type Props = {
  children: ReactNode

  resetKey?: string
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
    return props.resetKey === state.resetKey
      ? null
      : { error: undefined, resetKey: props.resetKey }
  }

  render() {
    if (this.state.error === undefined) return this.props.children

    return (
      <div role="alert" className="notice error">
        <p>{convexErrorMessage(this.state.error)}</p>
        <button type="button" onClick={() => this.setState({ error: undefined })}>
          Pokušaj ponovo
        </button>
      </div>
    )
  }
}
