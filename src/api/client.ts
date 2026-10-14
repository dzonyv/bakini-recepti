import type { AuthResponse, User } from "./types"

// Exact shapes only: a prefix check would let "/api/v1/recipes/../x" send the bearer token elsewhere.

const PROTECTED_IMAGE_URL =
  /^\/api\/v1\/(recipes\/\d+\/image|demo-images\/[a-z0-9-]+)$/

export function isProtectedImageUrl(
  url: string | null | undefined,
): url is string {
  return !!url && PROTECTED_IMAGE_URL.test(url)
}

export class ApiError extends Error {
  constructor(
    public status: number,

    public code: string,

    message: string,

    public fields: string[] = [],
  ) {
    super(message)
  }
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === "AI_LIMIT")
      return "AI limit je dostignut. Nastavite ručni unos ili pokušajte kasnije."

    if (error.code === "AI_TIMEOUT")
      return "AI servis nije odgovorio na vreme. Transkript je ostao u formi."

    if (error.code === "AI_UNAVAILABLE")
      return "AI servis nije podešen ili trenutno nije dostupan. Nastavite ručno."

    if (error.code === "AI_NOT_A_RECIPE")
      return "Tekst ne opisuje recept. AI pomoćnik služi samo za unos recepata."

    if (error.code === "AI_INVALID_RESULT")
      return "AI nije sastavio pouzdan nacrt. Dopunite recept ručno."

    if (error.code === "IMAGE_STORAGE_UNAVAILABLE")
      return "Recept je sačuvan, ali slika nije poslata. Pokušajte ponovo."

    if (error.status === 429)
      return "Previše zahteva u kratkom periodu. Sačekajte nekoliko minuta pa pokušajte ponovo."

    if (error.status === 0)
      return "Server nije dostupan. Proverite vezu i pokušajte ponovo."

    if (error.status >= 500)
      return "Server trenutno ne odgovara ispravno. Pokušajte ponovo malo kasnije."

    if (error.status === 401) return "Prijavite se ponovo da biste nastavili."

    if (error.status === 404) return "Traženi podatak više nije dostupan."

    if (error.status === 413)
      return "Fajl je prevelik. Izaberite sliku do 5 MB."

    if (error.status === 409)
      return "Podaci su promenjeni. Učitajte poslednju verziju pre ponovnog čuvanja."

    if (error.status === 422 || error.status === 400)
      return "Proverite unete podatke."
  }

  return "Zahtev nije uspeo. Pokušajte ponovo."
}

// Tokens stay in memory. The browser manages the HttpOnly refresh cookie.

export class ApiClient {
  private token: string | null = null

  private user: User | null = null

  private epoch = 0

  private refreshFlight: Promise<User> | null = null

  private listeners = new Set<() => void>()

  constructor(
    private base = "/api/v1",

    private transport: typeof fetch = (...args) => fetch(...args),
  ) {}

  snapshot = () => this.user

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)

    return () => {
      this.listeners.delete(listener)
    }
  }

  private expired = false

  /** True when a signed-in session ended without an explicit logout. */

  sessionExpired = () => this.expired

  private expire() {
    this.expired = this.user !== null

    this.token = null

    this.epoch++

    this.publish(null)
  }

  private publish(user: User | null) {
    if (user) this.expired = false

    this.user = user

    this.listeners.forEach((listener) => listener())
  }

  private async raw<T,>(
    path: string,

    init: RequestInit = {},

    token: string | null = null,
  ): Promise<T> {
    const headers = new Headers(init.headers)

    if (init.body && !(init.body instanceof FormData))
      headers.set("Content-Type", "application/json")

    if (token) headers.set("Authorization", `Bearer ${token}`)

    let response: Response

    try {
      response = await this.transport(this.base + path, {
        ...init,

        headers,

        credentials: "include",
      })
    } catch (error) {
      if (init.signal?.aborted) throw error

      throw new ApiError(0, "NETWORK", "Network unavailable")
    }

    if (!response.ok) {
      const problem: unknown = await response.json().catch(() => null)

      const data =
        problem && typeof problem === "object"
          ? problem as Record<string, unknown>
          : {}

      const fields = Array.isArray(data.fieldErrors)
        ? data.fieldErrors.flatMap((entry: unknown) => {
            if (!entry || typeof entry !== "object") return []

            const item = entry as Record<string, unknown>

            return typeof item.field === "string" &&
              typeof item.message === "string"
              ? [`${item.field}: ${item.message}`]
              : []
          })
        : []

      throw new ApiError(
        response.status,

        typeof data.code === "string" ? data.code : "HTTP_ERROR",

        typeof data.detail === "string" ? data.detail : "Request failed",

        fields,
      )
    }

    if (response.status === 204) return undefined as T

    return response.json() as Promise<T>
  }

  async authenticate(
    mode: "login" | "register",

    input: {
      email: string

      password: string

      displayName?: string
    },
  ) {
    // Complete any startup refresh before establishing a different session.

    await this.refreshFlight?.catch(() => undefined)

    const epoch = ++this.epoch

    const data = await this.raw<AuthResponse>(`/auth/${mode}`, {
      method: "POST",

      body: JSON.stringify(input),
    })

    if (epoch !== this.epoch)
      throw new ApiError(401, "SESSION_CHANGED", "Session changed")

    this.token = data.accessToken

    this.publish(data.user)

    return data.user
  }

  refresh(): Promise<User> {
    if (this.refreshFlight) return this.refreshFlight

    const epoch = this.epoch

    this.refreshFlight = this.raw<AuthResponse>("/auth/refresh", {
      method: "POST",
    })

      .then((data) => {
        if (epoch !== this.epoch)
          throw new ApiError(401, "SESSION_CHANGED", "Session changed")

        this.token = data.accessToken

        this.publish(data.user)

        return data.user
      })

      .catch((error: unknown) => {
        if (
          epoch === this.epoch &&
          error instanceof ApiError &&
          [400, 401].includes(error.status)
        ) {
          this.expire()
        }

        throw error
      })

      .finally(() => {
        this.refreshFlight = null
      })

    return this.refreshFlight
  }

  async restore() {
    try {
      return await this.refresh()
    } catch (error) {
      if (error instanceof ApiError && [400, 401, 429].includes(error.status))
        return null

      throw error
    }
  }

  async logout() {
    // A rotating refresh response must land before the server clears its cookie.

    await this.refreshFlight?.catch(() => undefined)

    await this.raw<void>("/auth/logout", { method: "POST" })

    this.epoch++

    this.token = null

    this.expired = false

    this.publish(null)
  }

  async request<T,>(
    path: string,

    init: RequestInit = {},

    authenticated = true,
  ): Promise<T> {
    if (!authenticated) return this.raw<T>(path, init)

    const epoch = this.epoch

    const sentToken = this.token

    if (!sentToken) throw new ApiError(401, "NO_SESSION", "Sign in required")

    let result: T

    try {
      result = await this.raw<T>(path, init, sentToken)
    } catch (error) {
      if (
        !(error instanceof ApiError) ||
        error.status !== 401 ||
        epoch !== this.epoch
      )
        throw error

      // A late 401 may arrive after a concurrent request already refreshed.

      if (sentToken === this.token) await this.refresh()

      if (epoch !== this.epoch || !this.token)
        throw new ApiError(401, "SESSION_CHANGED", "Session changed")

      try {
        result = await this.raw<T>(path, init, this.token)
      } catch (retryError) {
        if (
          epoch === this.epoch &&
          retryError instanceof ApiError &&
          retryError.status === 401
        ) {
          this.expire()
        }

        throw retryError
      }
    }

    if (epoch !== this.epoch)
      throw new ApiError(401, "SESSION_CHANGED", "Session changed")

    return result
  }

  async imageBlob(url: string): Promise<Blob> {
    if (!isProtectedImageUrl(url))
      throw new ApiError(400, "INVALID_IMAGE_URL", "Invalid image URL")

    // Resolve against the configured API base, like every other request.

    const target = this.base + url.slice("/api/v1".length)

    const send = () =>
      this.transport(target, {
        headers: this.token ? { Authorization: `Bearer ${this.token}` } : {},

        credentials: "include",
      })

    let response = await send()

    if (response.status === 401) {
      await this.refresh()

      response = await send()
    }

    if (!response.ok)
      throw new ApiError(
        response.status,

        "IMAGE_UNAVAILABLE",

        "Image unavailable",
      )

    return response.blob()
  }
}

export const api = new ApiClient(import.meta.env.VITE_API_BASE_URL || "/api/v1")
