import { act, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import type { OfflineRecipe } from "../lib/offlineStore"
import { saveSimpleMode } from "../lib/simpleMode"
import OfflineApp from "./OfflineApp"

const saved = vi.hoisted(() => ({ recipes: [] as unknown[] }))

vi.mock("../lib/offlineStore", () => ({
  listOfflineRecipes: () => Promise.resolve(saved.recipes),
}))

const recipe = {
  id: "r1",
  title: "Prebranac iz rerne",
  category: { id: "c1", name: "Glavno jelo", slug: "glavno-jelo" },
  prepTimeMinutes: 150,
  servings: 6,
  difficulty: "EASY",
  imageUrl: null,
  createdAt: 1,
  isFavorite: false,
  description: "Zapečeni pasulj.",
  ownerName: "Bakina kuhinja",
  canEdit: true,
  version: 0,
  ingredients: [{ ingredientId: "i1", name: "Pasulj", quantity: 500, unit: "g", note: null, position: 1 }],
  steps: [{ position: 1, instruction: "Peći 40 minuta." }],
} as unknown as OfflineRecipe

beforeEach(() => {
  saved.recipes = []
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false)
})

describe("app without the internet", () => {
  it("explains that no recipe is saved on this device yet", async () => {
    render(<OfflineApp />)

    expect(await screen.findByText(/još nema sačuvanih recepata/)).toBeInTheDocument()
    expect(screen.getByRole("status")).toHaveTextContent("Niste povezani na internet")
  })

  it("lists saved recipes and opens one for reading and cooking", async () => {
    saved.recipes = [recipe]
    const user = userEvent.setup()

    render(<OfflineApp />)
    await user.click(await screen.findByRole("button", { name: "Prebranac iz rerne" }))

    expect(window.location.hash).toBe("#/recept/r1")
    expect(screen.getByRole("heading", { name: "Prebranac iz rerne" })).toBeInTheDocument()
    expect(screen.getByText("Pasulj").closest("li")).toHaveTextContent("500 g")
    // Reading, servings, timers and cooking work; changes wait for the connection.
    await user.click(screen.getByRole("button", { name: "Više porcija" }))
    expect(screen.getByText("Pasulj").closest("li")).toHaveTextContent("583 g")
    expect(screen.getByRole("button", { name: /40 minuta/ })).toBeEnabled()
    expect(screen.getByRole("button", { name: "Kuvaj korak po korak" })).toBeEnabled()
    expect(screen.getByRole("button", { name: "Dodaj u omiljene" })).toBeDisabled()
    expect(screen.getByRole("button", { name: "Izmeni recept" })).toBeDisabled()
    expect(screen.getByRole("button", { name: "Obriši recept" })).toBeDisabled()
    expect(screen.getByRole("button", { name: "Na spisak za kupovinu" })).toBeDisabled()
    expect(screen.getByText(/rade kada se veza vrati/, { selector: ".offline-note" })).toBeInTheDocument()

    // The recipe has its own "Nazad", so the header does not repeat it.
    expect(screen.queryByRole("button", { name: "Sačuvani recepti" })).not.toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Nazad" }))
    expect(screen.getByRole("heading", { name: "Sačuvani recepti" })).toBeInTheDocument()
  })

  it("reads copies saved before the origin existed next to copies that carry it", async () => {
    window.location.hash = ""
    // `recipe` is a copy from an older app version: it has no `origin` field at all.
    expect(recipe).not.toHaveProperty("origin")
    saved.recipes = [recipe, { ...recipe, id: "r2", title: "Gibanica", origin: "Baka Mila" }]
    const user = userEvent.setup()

    render(<OfflineApp />)
    const [old, copy] = await screen.findAllByRole("article")
    expect(old).not.toHaveTextContent("Od:")
    expect(copy).toHaveTextContent("Od: Baka Mila")

    await user.click(screen.getByRole("button", { name: "Prebranac iz rerne" }))
    expect(screen.getByRole("heading", { name: "Prebranac iz rerne" })).toBeInTheDocument()
    expect(screen.queryByText(/^Od:/)).not.toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Nazad" }))
    await user.click(screen.getByRole("button", { name: "Gibanica" }))
    expect(screen.getByText("Od: Baka Mila")).toBeInTheDocument()
  })

  it("leads back to the saved recipes from the header in simple mode", async () => {
    saveSimpleMode(true)
    saved.recipes = [recipe]
    const user = userEvent.setup()

    render(<OfflineApp />)
    await user.click(await screen.findByRole("button", { name: "Prebranac iz rerne" }))
    expect(screen.getByRole("heading", { name: "Prebranac iz rerne" })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Nazad" })).not.toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Sačuvani recepti" }))

    expect(screen.getByRole("heading", { name: "Sačuvani recepti" })).toBeInTheDocument()
    expect(window.location.hash).toBe("")
  })

  it("opens a saved recipe from its link and says when a linked recipe is not saved", async () => {
    saved.recipes = [recipe]
    window.location.hash = "#/recept/r1"

    const { unmount } = render(<OfflineApp />)
    expect(await screen.findByRole("heading", { name: "Prebranac iz rerne" })).toBeInTheDocument()
    unmount()

    window.location.hash = "#/recept/drugi"
    render(<OfflineApp />)
    expect(await screen.findByRole("alert")).toHaveTextContent("nije sačuvan na uređaju")
  })

  it("starts another saved recipe fresh when the address changes from one recipe to another", async () => {
    const other = { ...recipe, id: "r2", title: "Sarma", servings: 4 } as OfflineRecipe
    saved.recipes = [recipe, other]
    window.location.hash = "#/recept/r1"
    const user = userEvent.setup()

    render(<OfflineApp />)
    await user.click(await screen.findByRole("button", { name: "Više porcija" }))
    expect(screen.getByText("7 porcija")).toBeInTheDocument()

    act(() => {
      window.location.hash = "#/recept/r2"
      window.dispatchEvent(new HashChangeEvent("hashchange"))
    })

    expect(await screen.findByRole("heading", { name: "Sarma" })).toBeInTheDocument()
    expect(screen.getByText("4 porcije")).toBeInTheDocument()
  })

  it("offers to reload once the connection is back", async () => {
    const online = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false)
    render(<OfflineApp />)
    await screen.findByText(/još nema sačuvanih recepata/)

    online.mockReturnValue(true)
    act(() => {
      window.dispatchEvent(new Event("online"))
    })

    expect(screen.getByRole("status")).toHaveTextContent("Veza je ponovo tu")
    expect(screen.getByRole("button", { name: "Osveži" })).toBeInTheDocument()
  })
})
