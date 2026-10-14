import { describe, expect, it, vi } from "vitest"

import {
  ApiClient,
  ApiError,
  errorMessage,
  isProtectedImageUrl,
} from "./client"

const user = {
  id: 1,

  email: "test@example.invalid",

  displayName: "Test",

  role: "USER",

  createdAt: "2026-09-07",
}

const auth = (token = "first", id = 1) => ({
  accessToken: token,

  user: { ...user, id },

  tokenType: "Bearer",

  expiresIn: 900,
})

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,

    headers: { "Content-Type": "application/json" },
  })

function deferred<T>() {
  let resolve: (value: T) => void = () => {
    throw new Error("Deferred promise not initialized")
  }

  const promise = new Promise<T>((done) => {
    resolve = done
  })

  return { promise, resolve }
}

describe("API session boundary", () => {
  it("keeps tokens out of browser storage and sends credentials and bearer headers", async () => {
    const fetcher = vi

      .fn<typeof fetch>()

      .mockResolvedValueOnce(json(auth()))

      .mockResolvedValueOnce(json({ id: 1 }))

    const client = new ApiClient("/api/v1", fetcher)

    await client.authenticate("login", {
      email: user.email,

      password: "test-only-password",
    })

    await client.request("/recipes/1")

    const options = fetcher.mock.calls[1][1]!

    expect(options.credentials).toBe("include")

    expect(new Headers(options.headers).get("Authorization")).toBe(
      "Bearer first",
    )

    expect(localStorage.length).toBe(0)

    expect(sessionStorage.length).toBe(0)
  })

  it("coalesces simultaneous refresh and does not refresh again for a late old-token 401", async () => {
    const delayed401 = deferred<Response>()

    let refreshes = 0

    const fetcher = vi.fn<typeof fetch>(async (url, init) => {
      if (String(url).endsWith("/auth/login")) return json(auth())

      if (String(url).endsWith("/auth/refresh")) {
        refreshes++

        return json(auth("second"))
      }

      if (new Headers(init?.headers).get("Authorization") === "Bearer first")
        return String(url).endsWith("/slow")
          ? delayed401.promise
          : json({}, 401)

      return json({ ok: true })
    })

    const client = new ApiClient("/api/v1", fetcher)

    await client.authenticate("login", {
      email: user.email,

      password: "test-only-password",
    })

    const slow = client.request("/slow")

    await Promise.all([client.request("/one"), client.request("/two")])

    delayed401.resolve(json({}, 401))

    await slow

    expect(refreshes).toBe(1)
  })

  it("clears authentication when refresh is rejected, without an infinite retry", async () => {
    const fetcher = vi

      .fn<typeof fetch>()

      .mockResolvedValueOnce(json(auth()))

      .mockResolvedValue(json({}, 401))

    const client = new ApiClient("/api/v1", fetcher)

    await client.authenticate("login", {
      email: user.email,

      password: "test-only-password",
    })

    await expect(client.request("/recipes")).rejects.toBeInstanceOf(ApiError)

    expect(client.snapshot()).toBeNull()

    expect(client.sessionExpired()).toBe(true)

    expect(fetcher).toHaveBeenCalledTimes(3)
  })

  it("does not report an expired session for startup without a cookie or an explicit logout", async () => {
    const startup = new ApiClient(
      "",

      vi.fn<typeof fetch>().mockResolvedValue(json({}, 401)),
    )

    expect(await startup.restore()).toBeNull()

    expect(startup.sessionExpired()).toBe(false)

    const fetcher = vi

      .fn<typeof fetch>()

      .mockResolvedValueOnce(json(auth()))

      .mockResolvedValueOnce(new Response(null, { status: 204 }))

    const client = new ApiClient("/api/v1", fetcher)

    await client.authenticate("login", {
      email: user.email,

      password: "test-only-password",
    })

    await client.logout()

    expect(client.sessionExpired()).toBe(false)
  })

  it("distinguishes a missing refresh cookie from an unavailable backend during startup", async () => {
    expect(
      await new ApiClient(
        "",

        vi.fn<typeof fetch>().mockResolvedValue(json({}, 400)),
      ).restore(),
    ).toBeNull()

    await expect(
      new ApiClient(
        "",

        vi.fn<typeof fetch>().mockRejectedValue(new TypeError("offline")),
      ).restore(),
    ).rejects.toMatchObject({ status: 0 })
  })

  it("does not refresh validation failures and parses Problem Details field errors", async () => {
    const fetcher = vi

      .fn<typeof fetch>()

      .mockResolvedValueOnce(json(auth()))

      .mockResolvedValueOnce(
        json(
          {
            code: "VALIDATION_FAILED",

            fieldErrors: [{ field: "title", message: "must not be blank" }],
          },

          422,
        ),
      )

    const client = new ApiClient("", fetcher)

    await client.authenticate("login", {
      email: user.email,

      password: "test-only-password",
    })

    await expect(
      client.request("/recipes", { method: "POST", body: "{}" }),
    ).rejects.toMatchObject({
      status: 422,

      fields: ["title: must not be blank"],
    })

    expect(fetcher).toHaveBeenCalledTimes(2)
  })

  it("rejects an old user's response after logout and another login", async () => {
    const pending = deferred<Response>()

    const fetcher = vi

      .fn<typeof fetch>()

      .mockResolvedValueOnce(json(auth()))

      .mockImplementationOnce(() => pending.promise)

      .mockResolvedValueOnce(new Response(null, { status: 204 }))

      .mockResolvedValueOnce(json(auth("other", 2)))

    const client = new ApiClient("", fetcher)

    await client.authenticate("login", {
      email: user.email,

      password: "test-only-password",
    })

    const request = client.request("/recipes")

    await client.logout()

    await client.authenticate("login", {
      email: "other@example.invalid",

      password: "test-only-password",
    })

    pending.resolve(json({ private: true }))

    await expect(request).rejects.toMatchObject({ code: "SESSION_CHANGED" })

    expect(client.snapshot()?.id).toBe(2)
  })

  it("waits for a rotating refresh before logout and prevents stale session restoration", async () => {
    const pending = deferred<Response>()

    const fetcher = vi

      .fn<typeof fetch>()

      .mockResolvedValueOnce(json(auth()))

      .mockImplementationOnce(() => pending.promise)

      .mockResolvedValueOnce(new Response(null, { status: 204 }))

    const client = new ApiClient("", fetcher)

    await client.authenticate("login", {
      email: user.email,

      password: "test-only-password",
    })

    const refresh = client.refresh()

    const logout = client.logout()

    expect(fetcher).toHaveBeenCalledTimes(2)

    pending.resolve(json(auth("second")))

    await refresh

    await logout

    expect(client.snapshot()).toBeNull()

    expect(fetcher.mock.calls[2][0]).toBe("/auth/logout")
  })

  it("does not retry a mutation after an uncertain network failure", async () => {
    const fetcher = vi

      .fn<typeof fetch>()

      .mockResolvedValueOnce(json(auth()))

      .mockRejectedValueOnce(new TypeError("offline"))

    const client = new ApiClient("", fetcher)

    await client.authenticate("login", {
      email: user.email,

      password: "test-only-password",
    })

    await expect(
      client.request("/recipes", { method: "POST", body: "{}" }),
    ).rejects.toMatchObject({ status: 0 })

    expect(fetcher).toHaveBeenCalledTimes(2)
  })

  it("shows sign-in when startup refresh is limited", async () => {
    const client = new ApiClient(
      "/api/v1",

      vi.fn<typeof fetch>().mockResolvedValue(json({}, 429)),
    )

    await expect(client.restore()).resolves.toBeNull()

    expect(
      errorMessage(new ApiError(429, "RATE_LIMITED", "Too many requests")),
    ).toContain("Previše zahteva")

    expect(
      errorMessage(new ApiError(422, "AI_NOT_A_RECIPE", "Not a recipe")),
    ).toContain("ne opisuje recept")
  })

  it("fetches bundled demo images with the signed-in token", async () => {
    const fetcher = vi

      .fn<typeof fetch>()

      .mockResolvedValueOnce(json(auth()))

      .mockResolvedValueOnce(
        new Response("png", { headers: { "Content-Type": "image/png" } }),
      )

    const client = new ApiClient("/api/v1", fetcher)

    await client.authenticate("login", {
      email: user.email,

      password: "test-only-password",
    })

    await expect(
      client.imageBlob("/api/v1/demo-images/prebranac"),

      // Node's fetch returns its own Blob class, not jsdom's, so compare by shape.
    ).resolves.toMatchObject({ size: 3, type: "image/png" })

    expect(
      new Headers(fetcher.mock.calls[1][1]?.headers).get("Authorization"),
    ).toBe("Bearer first")
  })

  it("sends the token only to exact protected image paths", async () => {
    expect(isProtectedImageUrl("/api/v1/recipes/12/image")).toBe(true)

    expect(isProtectedImageUrl("/api/v1/demo-images/prebranac")).toBe(true)

    expect(isProtectedImageUrl("/api/v1/recipes/../admin/users")).toBe(false)

    expect(isProtectedImageUrl("https://example.test/a.jpg")).toBe(false)

    const fetcher = vi.fn<typeof fetch>()

    const client = new ApiClient("/api/v1", fetcher)

    await expect(
      client.imageBlob("/api/v1/recipes/../admin/users"),
    ).rejects.toMatchObject({ code: "INVALID_IMAGE_URL" })

    expect(fetcher).not.toHaveBeenCalled()
  })

  it("loads protected images through the configured API base", async () => {
    const fetcher = vi

      .fn<typeof fetch>()

      .mockResolvedValue(
        new Response("png", { headers: { "Content-Type": "image/png" } }),
      )

    const client = new ApiClient("https://api.example.test/api/v1", fetcher)

    await client.imageBlob("/api/v1/recipes/5/image")

    expect(fetcher.mock.calls[0][0]).toBe(
      "https://api.example.test/api/v1/recipes/5/image",
    )
  })
})
