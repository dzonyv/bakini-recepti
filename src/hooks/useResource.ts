import { useEffect, useState } from "react"

import { api } from "../api/client"

export default function useResource<T>(
  path: string,

  revision = 0,

  authenticated = true,
) {
  const [state, setState] = useState<{
    path: string

    revision: number

    data?: T

    error?: unknown

    loading: boolean
  }>({ path, revision, loading: true })

  const [retry, setRetry] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    // Same path (reload or revision bump): keep showing the previous data while revalidating, so lists do not unmount, flicker and refetch every image on a favorite toggle.

    setState((previous) =>
      previous.path === path
        ? { path, revision, data: previous.data, loading: true }
        : { path, revision, loading: true },
    )

    api

      .request<T>(path, { signal: controller.signal }, authenticated)

      .then((data) => {
        if (!controller.signal.aborted)
          setState({ path, revision, data, loading: false })
      })

      .catch((error: unknown) => {
        if (!controller.signal.aborted)
          setState({ path, revision, error, loading: false })
      })

    return () => controller.abort()
  }, [path, revision, authenticated, retry])

  // Do not display data for a previous page/filter during the next render; data for the same path stays visible while it is revalidated.

  const current: {
    data?: T

    error?: unknown

    loading: boolean
  } =
    state.path !== path
      ? { loading: true }
      : state.revision === revision
        ? state
        : { data: state.data, loading: true }

  return { ...current, reload: () => setRetry((value) => value + 1) }
}
