import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { getFunctionName } from "convex/server"
import { ConvexError } from "convex/values"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { SignedInApp } from "./App"
import { srLatin, toLatin } from "./lib/latin"

// Convex and Clerk are replaced by in-memory fakes keyed by function name.
const results: Record<string, unknown> = {}

const mutations: Record<string, ReturnType<typeof vi.fn>> = {}

// Last arguments each query was called with, to check what filters reach the server.
const queryArgs: Record<string, unknown> = {}

vi.mock("convex/react", () => ({
  useQuery: (reference: unknown, args?: { id?: string }) => {
    const name = getFunctionName(reference as never)
    queryArgs[name] = args
    const value = results[name === "recipes:get" ? `recipes:get:${args?.id}` : name]
    if (value instanceof Error) throw value
    return value
  },
  useMutation: (reference: unknown) =>
    mutations[getFunctionName(reference as never)] ?? (() => Promise.resolve("user-id")),
}))

vi.mock("@clerk/react", () => ({ UserButton: () => <span>korisnički meni</span> }))

const summary = {
  id: "r1",
  title: "Prebranac iz rerne",
  category: { id: "c1", name: "Glavno jelo", slug: "glavno-jelo" },
  prepTimeMinutes: 150,
  servings: 6,
  difficulty: "EASY",
  imageUrl: null,
  createdAt: 1,
  isFavorite: false,
}

beforeEach(() => {
  for (const key of Object.keys(results)) delete results[key]
  for (const key of Object.keys(mutations)) delete mutations[key]
  for (const key of Object.keys(queryArgs)) delete queryArgs[key]
  results["categories:list"] = [summary.category]
  results["recipes:list"] = { items: [summary], hasMore: false }
})

describe("family app", () => {
  it("tells a pending member to wait for approval and loads no recipes", () => {
    results["users:me"] = { displayName: "Mira", status: "PENDING", role: "USER" }

    render(<SignedInApp />)

    expect(screen.getByRole("status")).toHaveTextContent("čeka odobrenje")
    expect(screen.queryByText("Prebranac iz rerne")).not.toBeInTheDocument()
  })

  it("lists recipes and opens a detail with ingredients and steps", async () => {
    results["users:me"] = { displayName: "Mira", status: "ACTIVE", role: "USER" }
    results["recipes:get:r1"] = {
      ...summary,
      description: "Zapečeni pasulj.",
      ownerName: "Bakina kuhinja",
      canEdit: false,
      version: 0,
      ingredients: [{ ingredientId: "i1", name: "Pasulj", quantity: 500, unit: "g", note: null, position: 1 }],
      steps: [{ position: 1, instruction: "Skuvati pasulj." }],
    }

    render(<SignedInApp />)
    await userEvent.click(screen.getByRole("button", { name: "Prebranac iz rerne" }))

    expect(screen.getByRole("heading", { name: "Prebranac iz rerne" })).toBeInTheDocument()
    expect(screen.getByText("500 g Pasulj")).toBeInTheDocument()
    expect(screen.getByText("Skuvati pasulj.")).toBeInTheDocument()
  })

  it("shows a Serbian message when a recipe no longer exists", async () => {
    results["users:me"] = { displayName: "Mira", status: "ACTIVE", role: "USER" }
    results["recipes:get:r1"] = new ConvexError({ code: "NOT_FOUND", message: "Recept ne postoji." })
    vi.spyOn(console, "error").mockImplementation(() => undefined)

    render(<SignedInApp />)
    await userEvent.click(screen.getByRole("button", { name: "Prebranac iz rerne" }))

    expect(screen.getByRole("alert")).toHaveTextContent("Recept ne postoji.")
  })
})

describe("recipe editing", () => {
  const detail = {
    ...summary,
    description: null,
    ownerName: "Mira",
    canEdit: true,
    version: 3,
    ingredients: [{ ingredientId: "i1", name: "Pasulj", quantity: 500, unit: "g", note: null, position: 1 }],
    steps: [{ position: 1, instruction: "Skuvati." }],
  }

  beforeEach(() => {
    results["users:me"] = { displayName: "Mira", status: "ACTIVE", role: "USER" }
    results["ingredients:list"] = [
      { id: "i1", name: "Pasulj" },
      { id: "i2", name: "Šargarepa" },
    ]
  })

  it("creates a recipe with catalog ingredients, decimal comma and reordered steps", async () => {
    const create = vi.fn(() => Promise.resolve("r9"))
    mutations["recipes:create"] = create
    results["recipes:get:r9"] = { ...detail, id: "r9", title: "Čorba" }
    const user = userEvent.setup()

    render(<SignedInApp />)
    await user.click(screen.getByRole("button", { name: "Dodaj recept" }))
    await user.type(screen.getByLabelText("Naziv recepta"), "Čorba")
    await user.selectOptions(screen.getByLabelText("Kategorija"), "c1")
    await user.type(screen.getByLabelText("Pretraga sastojaka"), "sargar")
    await user.click(screen.getByRole("button", { name: "+ Šargarepa" }))
    await user.type(screen.getByLabelText("Količina za Šargarepa"), "0,5")
    await user.type(screen.getByLabelText("Korak 1"), "Iseckati.")
    await user.click(screen.getByRole("button", { name: "Dodaj korak" }))
    await user.type(screen.getByLabelText("Korak 2"), "Skuvati.")
    await user.click(screen.getByRole("button", { name: "Pomeri korak 2 gore" }))
    await user.click(screen.getByRole("button", { name: "Sačuvaj recept" }))

    expect(create).toHaveBeenCalledWith({
      recipe: expect.objectContaining({
        title: "Čorba",
        categoryId: "c1",
        ingredients: [{ ingredientId: "i2", quantity: 0.5, unit: null, note: null }],
        steps: ["Skuvati.", "Iseckati."],
      }),
    })
    expect(await screen.findByRole("heading", { name: "Čorba" })).toBeInTheDocument()
  })

  it("explains missing fields and invalid quantities before saving", async () => {
    const create = vi.fn()
    mutations["recipes:create"] = create
    const user = userEvent.setup()

    render(<SignedInApp />)
    await user.click(screen.getByRole("button", { name: "Dodaj recept" }))
    await user.click(screen.getByRole("button", { name: "Sačuvaj recept" }))
    expect(screen.getByRole("alert")).toHaveTextContent("Unesite naziv")

    await user.type(screen.getByLabelText("Naziv recepta"), "Pasulj")
    await user.selectOptions(screen.getByLabelText("Kategorija"), "c1")
    await user.click(screen.getByRole("button", { name: "+ Pasulj" }))
    await user.type(screen.getByLabelText("Količina za Pasulj"), "pola")
    await user.type(screen.getByLabelText("Korak 1"), "Skuvati.")
    await user.click(screen.getByRole("button", { name: "Sačuvaj recept" }))

    expect(screen.getByRole("alert")).toHaveTextContent("Količina mora biti pozitivan broj")
    expect(create).not.toHaveBeenCalled()
  })

  it("edits the saved version and offers to reload after a conflict", async () => {
    const update = vi.fn(() =>
      Promise.reject(new ConvexError({ code: "VERSION_CONFLICT", message: "Recept je u međuvremenu izmenjen." })),
    )
    mutations["recipes:update"] = update
    results["recipes:get:r1"] = detail
    const user = userEvent.setup()

    const { rerender } = render(<SignedInApp />)
    await user.click(screen.getByRole("button", { name: "Prebranac iz rerne" }))
    await user.click(screen.getByRole("button", { name: "Izmeni recept" }))
    expect(screen.getByLabelText("Količina za Pasulj")).toHaveValue("500")
    await user.clear(screen.getByLabelText("Naziv recepta"))
    await user.type(screen.getByLabelText("Naziv recepta"), "Prebranac")
    await user.click(screen.getByRole("button", { name: "Sačuvaj recept" }))

    expect(update).toHaveBeenCalledWith(expect.objectContaining({ id: "r1", version: 3 }))
    expect(screen.getByRole("alert")).toHaveTextContent("u međuvremenu izmenjen")

    // Convex pushes the newer version to live queries; the fake needs a re-render for that.
    results["recipes:get:r1"] = { ...detail, version: 4, title: "Tuđa izmena" }
    rerender(<SignedInApp />)
    expect(screen.getByLabelText("Naziv recepta")).toHaveValue("Prebranac")
    await user.click(screen.getByRole("button", { name: /Učitaj najnoviju verziju/ }))
    expect(screen.getByLabelText("Naziv recepta")).toHaveValue("Tuđa izmena")
  })

  it("deletes only after confirmation and returns to the list", async () => {
    const remove = vi.fn(() => Promise.resolve(null))
    mutations["recipes:remove"] = remove
    results["recipes:get:r1"] = detail
    const user = userEvent.setup()

    render(<SignedInApp />)
    await user.click(screen.getByRole("button", { name: "Prebranac iz rerne" }))
    await user.click(screen.getByRole("button", { name: "Obriši recept" }))
    await user.click(screen.getByRole("button", { name: "Odustani" }))
    expect(remove).not.toHaveBeenCalled()

    await user.click(screen.getByRole("button", { name: "Obriši recept" }))
    await user.click(screen.getByRole("button", { name: "Da, obriši" }))

    expect(remove).toHaveBeenCalledWith({ id: "r1" })
    expect(await screen.findByRole("button", { name: "Dodaj recept" })).toBeInTheDocument()
    expect(screen.queryByRole("heading", { name: "Prebranac iz rerne" })).not.toBeInTheDocument()
  })

  it("hides edit and delete on someone else's recipe", async () => {
    results["recipes:get:r1"] = { ...detail, canEdit: false }

    render(<SignedInApp />)
    await userEvent.click(screen.getByRole("button", { name: "Prebranac iz rerne" }))

    expect(screen.queryByRole("button", { name: "Izmeni recept" })).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Obriši recept" })).not.toBeInTheDocument()
  })
})

describe("favorites and filters", () => {
  beforeEach(() => {
    results["users:me"] = { displayName: "Mira", status: "ACTIVE", role: "USER" }
  })

  it("toggles a favorite from the recipe card", async () => {
    const setFavorite = vi.fn(() => Promise.resolve(true))
    mutations["favorites:set"] = setFavorite

    render(<SignedInApp />)
    await userEvent.click(screen.getByRole("button", { name: "Dodaj u omiljene: Prebranac iz rerne" }))

    expect(setFavorite).toHaveBeenCalledWith({ recipeId: "r1", favorite: true })
  })

  it("sends difficulty, time range and sort to the server and ignores a reversed range", async () => {
    const user = userEvent.setup()

    render(<SignedInApp />)
    await user.selectOptions(screen.getByLabelText("Težina"), "MEDIUM")
    await user.type(screen.getByLabelText("Od minuta"), "60")
    await user.type(screen.getByLabelText("Do minuta"), "120")
    await user.selectOptions(screen.getByLabelText("Redosled"), "title")

    expect(queryArgs["recipes:list"]).toMatchObject({
      difficulty: "MEDIUM",
      minPrepTime: 60,
      maxPrepTime: 120,
      sort: "title",
      limit: 24,
    })

    await user.clear(screen.getByLabelText("Do minuta"))
    await user.type(screen.getByLabelText("Do minuta"), "30")

    expect(screen.getByText(/se vreme ne filtrira/)).toBeInTheDocument()
    expect(queryArgs["recipes:list"]).toMatchObject({ minPrepTime: undefined, maxPrepTime: undefined })
  })

  it("shows favorites on their own screen and returns there from a recipe", async () => {
    results["recipes:get:r1"] = {
      ...summary,
      isFavorite: true,
      description: null,
      ownerName: "Bakina kuhinja",
      canEdit: false,
      version: 0,
      ingredients: [],
      steps: [],
    }
    const setFavorite = vi.fn(() => Promise.resolve(false))
    mutations["favorites:set"] = setFavorite
    const user = userEvent.setup()

    render(<SignedInApp />)
    await user.click(screen.getByRole("button", { name: "Omiljeni" }))
    expect(screen.getByRole("heading", { name: "Omiljeni recepti" })).toBeInTheDocument()
    expect(queryArgs["recipes:list"]).toMatchObject({ favoritesOnly: true })

    await user.click(screen.getByRole("button", { name: "Prebranac iz rerne" }))
    await user.click(screen.getByRole("button", { name: "Ukloni iz omiljenih" }))
    expect(setFavorite).toHaveBeenCalledWith({ recipeId: "r1", favorite: false })

    await user.click(screen.getByRole("button", { name: "Nazad" }))
    expect(screen.getByRole("heading", { name: "Omiljeni recepti" })).toBeInTheDocument()
  })

  it("explains an empty favorites list", async () => {
    results["recipes:list"] = { items: [], hasMore: false }

    render(<SignedInApp />)
    await userEvent.click(screen.getByRole("button", { name: "Omiljeni" }))

    expect(screen.getByText("Još nema omiljenih")).toBeInTheDocument()
  })
})

describe("screen in the URL", () => {
  beforeEach(() => {
    results["users:me"] = { displayName: "Mira", status: "ACTIVE", role: "USER" }
    results["recipes:get:r1"] = {
      ...summary,
      description: null,
      ownerName: "Bakina kuhinja",
      canEdit: false,
      version: 0,
      ingredients: [],
      steps: [],
    }
  })

  it("reopens the same screen after a refresh", () => {
    window.history.replaceState(null, "", "/#/omiljeni")

    render(<SignedInApp />)

    expect(screen.getByRole("heading", { name: "Omiljeni recepti" })).toBeInTheDocument()
  })

  it("opens a recipe link directly", () => {
    window.history.replaceState(null, "", "/#/recept/r1")

    render(<SignedInApp />)

    expect(screen.getByRole("heading", { name: "Prebranac iz rerne" })).toBeInTheDocument()
  })

  it("writes navigation to the URL and follows the browser back button", async () => {
    render(<SignedInApp />)
    await userEvent.click(screen.getByRole("button", { name: "Prebranac iz rerne" }))
    expect(window.location.hash).toBe("#/recept/r1")

    window.history.replaceState(null, "", "/#/")
    window.dispatchEvent(new PopStateEvent("popstate"))

    expect(await screen.findByRole("heading", { name: /Vaši recepti/ })).toBeInTheDocument()
  })
})

describe("loading", () => {
  it("shows the app skeleton instead of text while the account loads", () => {
    results["users:me"] = undefined

    render(<SignedInApp />)

    expect(screen.getByRole("status")).toHaveTextContent("Učitavanje aplikacije")
    expect(screen.queryByText(/Povezivanje naloga/)).not.toBeInTheDocument()
  })
})

describe("Serbian Latin localization", () => {
  it("transliterates Cyrillic, including two-letter sounds", () => {
    expect(toLatin("Копирај љубав, њива, џем")).toBe("Kopiraj ljubav, njiva, džem")
    expect(JSON.stringify(srLatin)).not.toMatch(/[Ѐ-ӿ]/)
  })
})
