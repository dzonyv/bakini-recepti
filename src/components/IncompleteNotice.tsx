import type { ReactNode } from "react"

const DEFAULT_TEXT =
  "Neki recepti su veoma dugački, pa je pregledan samo deo kolekcije. Suzite pretragu ili izaberite kategoriju."

/**
 * Shown when the server read only part of the recipes (some are very long) and the results may
 * be missing a few. Narrowing the search or choosing a category reads fewer recipes; `action`
 * offers a way to read on where there is one.
 */
export default function IncompleteNotice({ children, action }: { children?: string; action?: ReactNode }) {
  if (!action)
    return (
      <p className="notice" role="status">
        {children ?? DEFAULT_TEXT}
      </p>
    )

  return (
    <div className="notice" role="status">
      <p>{children ?? DEFAULT_TEXT}</p>
      <div className="notice-actions">{action}</div>
    </div>
  )
}
