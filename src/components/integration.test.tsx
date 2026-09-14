import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { act, fireEvent, render, screen, waitFor } from "@testing-library/react"

import userEvent from "@testing-library/user-event"

import { api, ApiError } from "../api/client"

import AuthScreen from "./AuthScreen"

import RecipeList from "./RecipeList"

import RecipeForm from "./RecipeForm"

import RecipeDetail from "./RecipeDetail"

import type { RecipeDetail as Detail } from "../api/types"

const category = { id: 1, name: "Glavno jelo", slug: "glavno-jelo" }

class FakeSpeechRecognition {
  static instances: FakeSpeechRecognition[] = []

  lang = ""
  continuous = false
  interimResults = false
  started = false
  onstart: (() => void) | null = null
  onend: (() => void) | null = null
  onerror: ((event: { error: string }) => void) | null = null
  onresult: ((event: {
    resultIndex: number
    results: ArrayLike<{ isFinal: boolean, 0: { transcript: string } }>
  }) => void) | null = null

  constructor() {
    FakeSpeechRecognition.instances.push(this)
  }

  start() {
    this.started = true
    this.onstart?.()
  }

  stop() {
    this.onend?.()
  }

  abort() {
    this.onend?.()
  }

  emitFinal(transcript: string) {
    this.onresult?.({
      resultIndex: 0,
      results: [{ isFinal: true, 0: { transcript } }],
    })
  }
}

afterEach(() => {
  Reflect.deleteProperty(window, "SpeechRecognition")
  Reflect.deleteProperty(window, "webkitSpeechRecognition")
  FakeSpeechRecognition.instances = []
})

const recipe: Detail = {
  id: 7,
  title: "Pasulj",
  description: "Porodični recept",
  category,
  prepTimeMinutes: 60,
  servings: 4,
  difficulty: "EASY",
  imageUrl: null,
  isFavorite: false,
  createdAt: "2026-09-07",
  updatedAt: "2026-09-07",
  version: 2,
  ingredients: [
    {
      ingredientId: 3,
      name: "So",
      quantity: 1,
      unit: "g",
      note: null,
      position: 1,
    },
  ],
  steps: [{ position: 1, instruction: "Skuvati." }],
}

const page = (content: unknown[], number = 0, last = true) => ({
  content,
  page: number,
  size: 12,
  totalElements: content.length,
  totalPages: last ? number + 1 : 2,
  first: number === 0,
  last,
  sort: "createdAt,desc",
})

beforeEach(() => {
  vi.spyOn(api, "request").mockImplementation(
    async <T,>(path: string): Promise<T> => {
      if (path === "/categories") return [category] as T

      if (path.startsWith("/ingredients"))
        return page([{ id: 3, name: "So" }]) as T

      if (path === "/recipes/7") return recipe as T

      return page([recipe]) as T
    },
  )
})

describe("authenticated recipe screens", () => {
  it("adds a dictated transcript to the recipe description", async () => {
    Object.defineProperty(window, "SpeechRecognition", {
      configurable: true,
      value: FakeSpeechRecognition,
    })

    render(<RecipeForm onSaved={vi.fn()} onCancel={vi.fn()} />)

    const user = userEvent.setup()
    await user.click(
      await screen.findByRole("button", { name: "Diktiraj opis" }),
    )

    await act(async () =>
      FakeSpeechRecognition.instances.find((instance) => instance.started)!.emitFinal(
        "Pasulj se kuva lagano.",
      ),
    )

    expect(screen.getByLabelText("Opis")).toHaveValue("Pasulj se kuva lagano.")
  })

  it("keeps recipe fields usable when speech recognition is unavailable", async () => {
    render(<RecipeForm onSaved={vi.fn()} onCancel={vi.fn()} />)

    expect(
      await screen.findAllByText(
        "Glasovni unos nije podržan u ovom browseru. Tekst možete uneti ručno.",
      ),
    ).not.toHaveLength(0)
  })
  it("submits registration fields and reports rejected login without losing email", async () => {
    const authenticate = vi
      .spyOn(api, "authenticate")
      .mockRejectedValue(new ApiError(401, "BAD_CREDENTIALS", "bad"))

    render(<AuthScreen />)
    const user = userEvent.setup()

    await user.type(screen.getByLabelText("Email"), "test@example.invalid")

    await user.type(screen.getByLabelText("Lozinka"), "test-only-password")

    await user.click(screen.getByRole("button", { name: "Prijavi se" }))

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Email ili lozinka",
    )

    expect(screen.getByLabelText("Email")).toHaveValue("test@example.invalid")

    await user.click(screen.getByRole("button", { name: /Nemate nalog/ }))

    await user.type(screen.getByLabelText("Ime"), "Ana")

    await user.click(screen.getByRole("button", { name: "Registruj se" }))

    expect(authenticate).toHaveBeenLastCalledWith("register", {
      email: "test@example.invalid",
      password: "test-only-password",
      displayName: "Ana",
    })
  })

  it("sends search, category and sort to the server and resets pagination", async () => {
    vi.mocked(api.request).mockImplementation(
      async <T,>(path: string): Promise<T> =>
        (path === "/categories"
          ? [category]
          : page(
              [recipe],
              new URL("http://local" + path).searchParams.get("page") === "1"
                ? 1
                : 0,
              false,
            )) as T,
    )

    render(<RecipeList onOpen={vi.fn()} />)
    const user = userEvent.setup()

    await screen.findByRole("button", { name: "Pasulj" })

    await user.click(screen.getByRole("button", { name: "Sledeća" }))

    await waitFor(() =>
      expect(api.request).toHaveBeenCalledWith(
        expect.stringContaining("page=1"),
        expect.anything(),
        true,
      ),
    )

    await user.selectOptions(screen.getByLabelText("Kategorija"), "glavno-jelo")

    await user.selectOptions(screen.getByLabelText("Redosled"), "title,asc")

    await user.type(
      screen.getByLabelText("Pretraga", { exact: true }),
      "pasulj & luk",
    )

    await user.click(screen.getByRole("button", { name: "Pretraži" }))

    await waitFor(() =>
      expect(api.request).toHaveBeenLastCalledWith(
        expect.stringMatching(
          /page=0.*sort=title%2Casc.*q=pasulj\+%26\+luk.*category=glavno-jelo/,
        ),
        expect.anything(),
        true,
      ),
    )
  })

  it("keeps a favorite unchanged on failure and updates only after success", async () => {
    let favorite = false

    vi.mocked(api.request).mockImplementation(
      async <T,>(path: string, init?: RequestInit): Promise<T> => {
        if (path === "/categories") return [category] as T

        if (init?.method === "PUT") throw new ApiError(0, "NETWORK", "offline")

        return page([{ ...recipe, isFavorite: favorite }]) as T
      },
    )

    render(<RecipeList onOpen={vi.fn()} />)
    const user = userEvent.setup()

    const button = await screen.findByRole("button", {
      name: "Dodaj u omiljene: Pasulj",
    })

    await user.click(button)
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Server nije dostupan",
    )

    expect(button).toHaveAttribute("aria-pressed", "false")

    vi.mocked(api.request).mockImplementation(
      async <T,>(path: string, init?: RequestInit): Promise<T> => {
        if (init?.method === "PUT") {
          favorite = true
          return undefined as T
        }
        return (
          path === "/categories"
            ? [category]
            : page([{ ...recipe, isFavorite: favorite }])
        ) as T
      },
    )

    await user.click(button)

    expect(
      await screen.findByRole("button", {
        name: "Ukloni iz omiljenih: Pasulj",
      }),
    ).toHaveAttribute("aria-pressed", "true")
  })

  it("loads the favorites endpoint and handles an empty result", async () => {
    vi.mocked(api.request).mockImplementation(
      async <T,>(path: string): Promise<T> =>
        (path === "/categories" ? [category] : page([])) as T,
    )

    render(<RecipeList favorites onOpen={vi.fn()} />)

    expect(
      await screen.findByRole("heading", { name: "Još nema omiljenih" }),
    ).toBeInTheDocument()

    expect(api.request).toHaveBeenCalledWith(
      expect.stringContaining("/me/favorites?"),
      expect.anything(),
      true,
    )
  })

  it("discards late responses after a filter change", async () => {
    let resolve: (value: unknown) => void

    vi.mocked(api.request).mockImplementation(
      <T,>(path: string): Promise<T> => {
        if (path === "/categories") return Promise.resolve([category] as T)

        if (path.includes("sort=title%2Casc"))
          return Promise.resolve(
            page([{ ...recipe, title: "Nova lista" }]) as T,
          )

        return new Promise((done) => {
          resolve = (done as (value: unknown) => void)
        })
      },
    )

    render(<RecipeList onOpen={vi.fn()} />)

    await userEvent.selectOptions(
      screen.getByLabelText("Redosled"),
      "title,asc",
    )

    await screen.findByRole("button", { name: "Nova lista" })

    await act(async () => resolve(page([recipe])))

    expect(
      screen.queryByRole("button", { name: "Pasulj" }),
    ).not.toBeInTheDocument()
  })

  it("creates a recipe using catalog IDs and ordered ingredients and steps", async () => {
    const saved = vi.fn()

    vi.mocked(api.request).mockImplementation(
      async <T,>(path: string, init?: RequestInit): Promise<T> => {
        if (init?.method === "POST") return recipe as T
        return (
          path === "/categories" ? [category] : page([{ id: 3, name: "So" }])
        ) as T
      },
    )

    render(<RecipeForm onSaved={saved} onCancel={vi.fn()} />)
    const user = userEvent.setup()

    await user.type(screen.getByLabelText("Naziv recepta"), "Pasulj")

    await user.selectOptions(screen.getByLabelText("Kategorija"), "1")

    await user.click(await screen.findByRole("button", { name: "+ So" }))

    await user.type(screen.getByLabelText("Količina za So"), "2")

    await user.type(screen.getByLabelText("Jedinica za So"), "g")

    await user.type(screen.getByLabelText("Korak 1"), "Skuvati.")

    await user.click(screen.getByRole("button", { name: "Sačuvaj recept" }))

    await waitFor(() => expect(saved).toHaveBeenCalledWith(recipe))

    const input = JSON.parse(
      vi
        .mocked(api.request)
        .mock.calls.find(([, init]) => init?.method === "POST")![1]!
        .body as string,
    )

    expect(input).toMatchObject({
      title: "Pasulj",
      categoryId: 1,
      imageUrl: null,
      ingredients: [{ ingredientId: 3, quantity: 2, unit: "g", position: 1 }],
      steps: [{ position: 1, instruction: "Skuvati." }],
    })

    expect(input).not.toHaveProperty("version")
  })

  it("keeps the draft on a version conflict and reloads only when explicitly chosen", async () => {
    vi.mocked(api.request).mockImplementation(
      async <T,>(path: string, init?: RequestInit): Promise<T> => {
        if (init?.method === "PUT")
          throw new ApiError(409, "RECIPE_VERSION_CONFLICT", "conflict")

        return (
          path === "/categories"
            ? [category]
            : path === "/recipes/7"
              ? { ...recipe, title: "Druga izmena", version: 3 }
              : page([{ id: 3, name: "So" }])
        ) as T
      },
    )

    render(<RecipeForm initial={recipe} onSaved={vi.fn()} onCancel={vi.fn()} />)
    const user = userEvent.setup()

    await screen.findByRole("button", { name: "+ So" })

    await user.clear(screen.getByLabelText("Naziv recepta"))
    await user.type(screen.getByLabelText("Naziv recepta"), "Moj unos")

    await user.click(screen.getByRole("button", { name: "Sačuvaj recept" }))

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Podaci su promenjeni",
    )

    expect(screen.getByLabelText("Naziv recepta")).toHaveValue("Moj unos")

    expect(
      screen.getByRole("button", { name: "Sačuvaj recept" }),
    ).toBeDisabled()

    const input = JSON.parse(
      vi
        .mocked(api.request)
        .mock.calls.find(([, init]) => init?.method === "PUT")![1]!
        .body as string,
    )

    expect(input.version).toBe(2)

    await user.click(
      screen.getByRole("button", { name: "Zameni unos poslednjom verzijom" }),
    )

    await waitFor(() =>
      expect(screen.getByLabelText("Naziv recepta")).toHaveValue(
        "Druga izmena",
      ),
    )
  })

  it("requires an explicit delete confirmation and leaves detail visible on failure", async () => {
    const deleted = vi.fn()

    vi.mocked(api.request).mockImplementation(
      async <T,>(path: string, init?: RequestInit): Promise<T> => {
        if (init?.method === "DELETE")
          throw new ApiError(0, "NETWORK", "offline")
        return recipe as T
      },
    )

    render(
      <RecipeDetail
        id={7}
        onBack={vi.fn()}
        onEdit={vi.fn()}
        onDeleted={deleted}
      />,
    )
    const user = userEvent.setup()

    await user.click(
      await screen.findByRole("button", { name: "Obriši recept" }),
    )

    expect(
      vi
        .mocked(api.request)
        .mock.calls.some(([, init]) => init?.method === "DELETE"),
    ).toBe(false)

    await user.click(screen.getByRole("button", { name: "Da, obriši" }))

    await screen.findByRole("alert")
    expect(deleted).not.toHaveBeenCalled()

    expect(screen.getByRole("heading", { name: "Pasulj" })).toBeInTheDocument()
  })

  it("shows retry for failed loading without presenting an empty list", async () => {
    vi.mocked(api.request).mockRejectedValue(
      new ApiError(0, "NETWORK", "offline"),
    )

    render(
      <RecipeDetail
        id={7}
        onBack={vi.fn()}
        onEdit={vi.fn()}
        onDeleted={vi.fn()}
      />,
    )

    await screen.findByRole("alert")

    vi.mocked(api.request).mockResolvedValue(recipe)

    fireEvent.click(screen.getByRole("button", { name: "Pokušaj ponovo" }))

    expect(
      await screen.findByRole("heading", { name: "Pasulj" }),
    ).toBeInTheDocument()
  })
})
