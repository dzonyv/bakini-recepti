/**
 * Shown when the server read only part of the recipes (some are very long) and the results may
 * be missing a few. Narrowing the search or choosing a category reads fewer recipes.
 */
export default function IncompleteNotice({ children }: { children?: string }) {
  return (
    <p className="notice" role="status">
      {children ??
        "Neki recepti su veoma dugački, pa je pregledan samo deo kolekcije. Suzite pretragu ili izaberite kategoriju."}
    </p>
  )
}
