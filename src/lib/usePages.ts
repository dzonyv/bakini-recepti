import { useQueries } from "convex/react"
import { getFunctionName, type FunctionArgs, type FunctionReference, type FunctionReturnType } from "convex/server"
import { useMemo, useRef } from "react"

/** A query that returns one page of results after skipping `offset` of them. */
type PagedQuery = FunctionReference<
  "query",
  "public",
  {
    offset?: number

    limit?: number
  },
  {
    items: unknown[]

    hasMore: boolean

    /** The server stopped reading before the end, so results may be missing. */
    incomplete?: boolean
  }
>

type Item<Query extends PagedQuery> = FunctionReturnType<Query>["items"][number]

/**
 * Loads `pages` pages of `pageSize` results, each as its own live query, and joins them. The
 * server caps one request at 100 results, so "Učitaj još" adds a page instead of a larger
 * limit. Returns undefined until the first page arrives; an item that moved to a later page
 * while the list changed is shown once.
 */
export default function usePages<Query extends PagedQuery>(
  query: Query,
  args: Omit<FunctionArgs<Query>, "offset" | "limit">,
  pageSize: number,
  pages: number,
  key: (item: Item<Query>) => string,
):
  | {
      items: Item<Query>[]

      hasMore: boolean

      /** Some page was read only partly on the server; results may be missing. */
      incomplete: boolean
    }
  | undefined {
  // useQueries resubscribes whenever its object changes, so it changes only with the request.
  // Both inputs are new objects on every render (`api.recipes.list` is a fresh proxy each
  // time), so they are compared by function name and content, like useQuery does.
  const queryName = getFunctionName(query)
  const argsKey = JSON.stringify(args)
  const latest = useRef({ query, args })
  latest.current = { query, args }

  const requests = useMemo(() => {
    const result: Record<
      string,
      {
        query: Query

        args: FunctionArgs<Query>
      }
    > = {}
    for (let page = 0; page < pages; page++)
      result[page] = {
        query: latest.current.query,
        args: { ...latest.current.args, offset: page * pageSize, limit: pageSize } as FunctionArgs<Query>,
      }
    return result
  }, [queryName, argsKey, pageSize, pages])

  const results = useQueries(requests)

  const loaded: FunctionReturnType<Query>[] = []
  for (let page = 0; page < pages; page++) {
    const result = results[page] as FunctionReturnType<Query> | Error | undefined
    // Same as useQuery: a failed page reaches the nearest error boundary.
    if (result instanceof Error) throw result
    if (result === undefined) break
    loaded.push(result)
  }
  if (loaded.length === 0) return undefined

  const seen = new Set<string>()
  const items: Item<Query>[] = []
  for (const page of loaded)
    for (const item of page.items as Item<Query>[]) {
      const id = key(item)
      if (seen.has(id)) continue
      seen.add(id)
      items.push(item)
    }
  // While a later page is still loading, its button stays hidden.
  return {
    items,
    hasMore: loaded.length === pages && loaded[pages - 1].hasMore,
    incomplete: loaded.some((page) => page.incomplete === true),
  }
}
