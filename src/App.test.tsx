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

vi.mock("convex/react", () => ({
  useQuery: (reference: unknown, args?: { id?: string }) => {
    const name = getFunctionName(reference as never)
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
}

beforeEach(() => {
  for (const key of Object.keys(results)) delete results[key]
  for (const key of Object.keys(mutations)) delete mutations[key]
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

describe("Serbian Latin localization", () => {
  it("transliterates Cyrillic, including two-letter sounds", () => {
    expect(toLatin("Копирај љубав, њива, џем")).toBe("Kopiraj ljubav, njiva, džem")
    expect(JSON.stringify(srLatin)).not.toMatch(/[Ѐ-ӿ]/)
  })
})
