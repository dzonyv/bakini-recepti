import { srRS } from "@clerk/localizations"
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { getFunctionName } from "convex/server"
import { ConvexError } from "convex/values"
import type { ReactNode } from "react"
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest"

import App, { RequestAccessScreen, SignedInApp } from "./App"
import { setMemberDevice } from "./lib/shareLink"
import { formatQuantity } from "./components/RecipeDetail"
import RecipeForm, { type RecipeDetailData } from "./components/RecipeForm"
import { greeting } from "./components/RecipeList"
import { HELP_TOPICS } from "./help/topics"
import { WHATS_NEW } from "./help/whatsNew"
import { srLatin, toLatin } from "./lib/latin"
import signOut from "./lib/signOut"
import { isoDay } from "./lib/week"

// Convex and Clerk are replaced by in-memory fakes keyed by function name.
const results: Record<string, unknown> = {}

const mutations: Record<string, ReturnType<typeof vi.fn>> = {}

// Last arguments each query was called with, to check what filters reach the server.
const queryArgs: Record<string, unknown> = {}

// Which of Convex's sign-in gates renders its children in tests of the whole App.
const session: { state: "signed-in" | "signed-out" } = { state: "signed-out" }

vi.mock("convex/react", () => ({
  ConvexReactClient: class {},
  ConvexProvider: ({ children }: { children: ReactNode }) => children,
  AuthLoading: () => null,
  Authenticated: ({ children }: { children: ReactNode }) => (session.state === "signed-in" ? children : null),
  Unauthenticated: ({ children }: { children: ReactNode }) => (session.state === "signed-out" ? children : null),
  useQuery: (reference: unknown, args?: { id?: string }) => {
    const name = getFunctionName(reference as never)
    queryArgs[name] = args
    const value = results[name === "recipes:get" ? `recipes:get:${args?.id}` : name]
    if (value instanceof Error) throw value
    return value
  },
  // Paged lists: each page is looked up as "name@offset" (or "name@c<creationTime>" when it
  // continues from a cursor) first, then by name alone.
  useQueries: (
    queries: Record<string, { query: unknown; args: { offset?: number; cursor?: { creationTime: number } } }>,
  ) =>
    Object.fromEntries(
      Object.entries(queries).map(([key, { query, args }]) => {
        const name = getFunctionName(query as never)
        queryArgs[name] = args
        const at = args.cursor ? `c${args.cursor.creationTime}` : `${args.offset ?? 0}`
        return [key, results[`${name}@${at}`] ?? results[name]]
      }),
    ),
  useConvex: () => ({
    query: (reference: unknown, args?: { id?: string }) => {
      const name = getFunctionName(reference as never)
      return Promise.resolve(results[name === "recipes:get" ? `recipes:get:${args?.id}` : name])
    },
  }),
  // Actions are faked like mutations, keyed by function name.
  useAction: (reference: unknown) =>
    mutations[getFunctionName(reference as never)] ?? (() => Promise.reject(new Error("no fake action"))),
  useMutation: (reference: unknown) =>
    mutations[getFunctionName(reference as never)] ?? (() => Promise.resolve("user-id")),
}))

vi.mock("convex/react-clerk", () => ({
  ConvexProviderWithClerk: ({ children }: { children: ReactNode }) => children,
}))

const clerk = { openUserProfile: vi.fn(), signOut: vi.fn(() => Promise.resolve()) }

const clerkUser: { user: { hasImage: boolean; imageUrl: string } | null } = { user: null }

// The Clerk token the photo upload sends to the Convex HTTP action.
const clerkAuth = { getToken: vi.fn((_options?: unknown) => Promise.resolve("token-1")), sessionClaims: undefined }

vi.mock("@clerk/react", () => ({
  ClerkProvider: ({ children }: { children: ReactNode }) => children,
  ClerkFailed: () => null,
  SignIn: () => <p>prijava</p>,
  useAuth: () => clerkAuth,
  UserButton: () => <span>korisnički meni</span>,
  useClerk: () => clerk,
  useUser: () => clerkUser,
  // Clerk's waitlist form; shows where its links lead.
  Waitlist: ({ signInUrl, afterJoinWaitlistUrl }: { signInUrl?: string; afterJoinWaitlistUrl?: string }) => (
    <form aria-label="Lista čekanja" data-sign-in={signInUrl} data-after-join={afterJoinWaitlistUrl} />
  ),
}))

// Whether a newer deploy is live; tests switch it on.
const newVersion = { available: false }

vi.mock("./lib/useNewVersion", () => ({ default: () => newVersion.available }))

// The device copy for reading without the internet (IndexedDB, which jsdom lacks).
const offlineStore = vi.hoisted(() => ({
  claimOfflineData: vi.fn(() => Promise.resolve()),
  clearOfflineData: vi.fn(() => Promise.resolve()),
  saveOfflineRecipe: vi.fn(() => Promise.resolve()),
  readOfflineRecipe: vi.fn((): Promise<unknown> => Promise.resolve(undefined)),
  removeOfflineRecipe: vi.fn(() => Promise.resolve()),
  listOfflineRecipes: vi.fn((): Promise<unknown[]> => Promise.resolve([])),
}))

vi.mock("./lib/offlineStore", () => offlineStore)

// jsdom has no canvas: tests choose what photo preparation returns.
vi.mock("./lib/prepareImage", () => ({
  prepareImage: vi.fn((file: File) => Promise.resolve(file)),
}))

// The label of the optional origin field in both recipe forms.
const ORIGIN = "Od koga je recept (nije obavezno)"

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
  for (const fake of Object.values(offlineStore)) fake.mockClear()
  offlineStore.readOfflineRecipe.mockImplementation(() => Promise.resolve(undefined))
  for (const key of Object.keys(results)) delete results[key]
  for (const key of Object.keys(mutations)) delete mutations[key]
  for (const key of Object.keys(queryArgs)) delete queryArgs[key]
  newVersion.available = false
  results["categories:list"] = [summary.category]
  results["recipes:list"] = { items: [summary], hasMore: false }
})

describe("family app", () => {
  it("tells a pending member to wait for approval and loads no recipes", () => {
    results["users:me"] = { displayName: "Mira", status: "PENDING", role: "USER" }

    render(<SignedInApp />)

    expect(screen.getByRole("heading", { level: 1, name: "Zdravo, Mira" })).toBeInTheDocument()
    expect(screen.getByRole("status")).toHaveTextContent("čeka odobrenje")
    expect(screen.getByText("Ova stranica se sama osveži čim nalog bude odobren.")).toBeInTheDocument()
    expect(screen.queryByText("Prebranac iz rerne")).not.toBeInTheDocument()
    expect(screen.getByRole("link", { name: /Nikola Vlačić/ })).toHaveAttribute("href", "https://github.com/dzonyv")
  })

  it("shows who made the app under the recipe screens", async () => {
    results["users:me"] = { displayName: "Mira", status: "ACTIVE", role: "USER" }

    render(<SignedInApp />)

    await screen.findByRole("button", { name: "Prebranac iz rerne" })
    expect(within(screen.getByRole("main")).getByText(/Razvio/)).toBeInTheDocument()
  })

  it("lets a pending member sign out from the waiting screen", async () => {
    results["users:me"] = { displayName: "Mira", status: "PENDING", role: "USER" }
    const user = userEvent.setup()

    render(<SignedInApp />)
    await user.click(screen.getByRole("button", { name: "Odjavi se" }))

    expect(clerk.signOut).toHaveBeenCalled()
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
    const line = screen.getByText("Pasulj").closest("li")!
    expect(line).toHaveTextContent("500 g")
    expect(screen.getByText("2 h 30 min")).toBeInTheDocument()
    expect(screen.getByText("Skuvati pasulj.")).toBeInTheDocument()
    // The recipe belongs to the list it was opened from: that item stays marked in the navigation.
    const nav = screen.getByRole("navigation", { name: "Glavna navigacija" })
    expect(within(nav).getByRole("button", { name: "Recepti" })).toHaveAttribute("aria-current", "true")
    expect(within(nav).getByRole("button", { name: "Omiljeni" })).not.toHaveAttribute("aria-current")
  })

  it("keeps the five navigation items in the order the phone capsule's sliding pill expects", () => {
    results["users:me"] = { displayName: "Mira", status: "ACTIVE", role: "USER" }

    render(<SignedInApp />)

    // src/index.css moves the pill by position: :nth-child(2) to (5) of the navigation.
    const nav = screen.getByRole("navigation", { name: "Glavna navigacija" })
    expect([...nav.children].map((item) => item.getAttribute("aria-label") ?? item.textContent)).toEqual([
      "Recepti",
      "Omiljeni",
      "Dodaj recept",
      "Kuhinja",
      "Nalog",
    ])
  })

  it("shows a Serbian message when a recipe no longer exists", async () => {
    results["users:me"] = { displayName: "Mira", status: "ACTIVE", role: "USER" }
    results["recipes:get:r1"] = new ConvexError({ code: "NOT_FOUND", message: "Recept ne postoji." })
    vi.spyOn(console, "error").mockImplementation(() => undefined)

    render(<SignedInApp />)
    await userEvent.click(screen.getByRole("button", { name: "Prebranac iz rerne" }))

    expect(screen.getByRole("heading", { name: "Ova stranica ne postoji." })).toBeInTheDocument()
    expect(screen.getByText(/negde zaturila/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Otvori kuvar" }))
    expect(window.location.hash).toBe("#/")
    expect(screen.getByRole("button", { name: "Prebranac iz rerne" })).toBeInTheDocument()
  })

  it("keeps the plain error message when loading a recipe fails for another reason", async () => {
    results["users:me"] = { displayName: "Mira", status: "ACTIVE", role: "USER" }
    results["recipes:get:r1"] = new ConvexError({ code: "FORBIDDEN", message: "Nemate pristup." })
    vi.spyOn(console, "error").mockImplementation(() => undefined)

    render(<SignedInApp />)
    await userEvent.click(screen.getByRole("button", { name: "Prebranac iz rerne" }))

    expect(screen.getByRole("alert")).toHaveTextContent("Nemate pristup.")
    expect(screen.queryByRole("heading", { name: "Ova stranica ne postoji." })).not.toBeInTheDocument()
  })

  it("shows grandma's note for an unknown address and returns to the recipes", async () => {
    results["users:me"] = { displayName: "Mira", status: "ACTIVE", role: "USER" }
    window.history.replaceState(null, "", "/#/nepostojeca-stranica")

    render(<SignedInApp />)

    expect(screen.getByRole("heading", { name: "Ova stranica ne postoji." })).toBeInTheDocument()
    expect(screen.getByText("Baka")).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Otvori kuvar" }))
    expect(window.location.hash).toBe("#/")
    expect(screen.getByRole("button", { name: "Prebranac iz rerne" })).toBeInTheDocument()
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
    // Lazy screen: wait until its code has loaded.
    await screen.findByRole("heading", { name: "Dodaj recept" })
    await user.type(await screen.findByLabelText("Naziv recepta"), "Čorba")
    await user.selectOptions(screen.getByLabelText("Kategorija"), "c1")
    await user.type(screen.getByLabelText("Pretraga sastojaka"), "sargar")
    await user.click(screen.getByRole("button", { name: "+ Šargarepa" }))
    await user.type(screen.getByLabelText("Količina za Šargarepa"), "0,5")
    await user.type(screen.getByLabelText("Korak 1"), "Iseckati.")
    await user.click(screen.getByRole("button", { name: "Dodaj korak" }))
    await user.type(screen.getByLabelText("Korak 2"), "Skuvati.")
    await user.click(screen.getByRole("button", { name: "Pomeri korak 2 gore" }))
    await user.click(screen.getByRole("button", { name: "Teško" }))
    expect(screen.getByRole("button", { name: "Teško" })).toHaveAttribute("aria-pressed", "true")
    await user.click(screen.getByRole("button", { name: "Jedna porcija više" }))
    expect(screen.getByLabelText("Broj porcija")).toHaveValue(5)
    await user.click(screen.getByRole("button", { name: "Sačuvaj recept" }))

    expect(create).toHaveBeenCalledWith({
      recipe: expect.objectContaining({
        title: "Čorba",
        categoryId: "c1",
        difficulty: "HARD",
        servings: 5,
        ingredients: [{ ingredientId: "i2", quantity: 0.5, unit: null, note: null }],
        steps: ["Skuvati.", "Iseckati."],
      }),
    })
    expect(await screen.findByRole("heading", { name: "Čorba" })).toBeInTheDocument()
  })

  it("saves whom a new recipe comes from and shows it under the title", async () => {
    const create = vi.fn(() => Promise.resolve("r9"))
    mutations["recipes:create"] = create
    results["recipes:get:r9"] = { ...detail, id: "r9", title: "Gibanica", origin: "Tetka Vesna, Valjevo" }
    const user = userEvent.setup()

    render(<SignedInApp />)
    await user.click(screen.getByRole("button", { name: "Dodaj recept" }))
    await screen.findByRole("heading", { name: "Dodaj recept" })
    const origin = screen.getByLabelText(ORIGIN)
    expect(origin).toHaveValue("")
    expect(origin).toHaveAttribute("placeholder", expect.stringContaining("Baka Mila"))
    await user.type(screen.getByLabelText("Naziv recepta"), "Gibanica")
    await user.type(origin, "Tetka Vesna, Valjevo")
    await user.selectOptions(screen.getByLabelText("Kategorija"), "c1")
    await user.type(screen.getByLabelText("Pretraga sastojaka"), "pasu")
    await user.click(screen.getByRole("button", { name: "+ Pasulj" }))
    await user.type(screen.getByLabelText("Korak 1"), "Ispeći.")
    await user.click(screen.getByRole("button", { name: "Sačuvaj recept" }))

    expect(create).toHaveBeenCalledWith({
      recipe: expect.objectContaining({ title: "Gibanica", origin: "Tetka Vesna, Valjevo" }),
    })
    expect(await screen.findByRole("heading", { name: "Gibanica" })).toBeInTheDocument()
    expect(screen.getByText("Od: Tetka Vesna, Valjevo")).toBeInTheDocument()
    expect(screen.getByText("Recept: Mira")).toBeInTheDocument()
  })

  it("shows the saved origin in the edit form and clears it when emptied", async () => {
    const update = vi.fn(() => Promise.resolve("r1"))
    mutations["recipes:update"] = update
    results["recipes:get:r1"] = { ...detail, origin: "Baka Mila" }
    const user = userEvent.setup()

    render(<SignedInApp />)
    await user.click(screen.getByRole("button", { name: "Prebranac iz rerne" }))
    expect(screen.getByText("Od: Baka Mila")).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Izmeni recept" }))
    await screen.findByRole("heading", { name: "Izmeni recept" })
    expect(screen.getByLabelText(ORIGIN)).toHaveValue("Baka Mila")
    await user.clear(screen.getByLabelText(ORIGIN))
    await user.click(screen.getByRole("button", { name: "Sačuvaj recept" }))

    expect(update).toHaveBeenCalledWith({ id: "r1", version: 3, recipe: expect.objectContaining({ origin: "" }) })
  })

  it("shows no origin line on a recipe without one", async () => {
    results["recipes:get:r1"] = { ...detail, origin: null }
    const user = userEvent.setup()

    render(<SignedInApp />)
    await user.click(screen.getByRole("button", { name: "Prebranac iz rerne" }))

    expect(screen.getByText("Recept: Mira")).toBeInTheDocument()
    expect(screen.queryByText(/^Od:/)).not.toBeInTheDocument()
  })

  it("asks before leaving a form with unsaved changes", async () => {
    const user = userEvent.setup()

    render(<SignedInApp />)
    await user.click(screen.getByRole("button", { name: "Dodaj recept" }))
    await screen.findByRole("heading", { name: "Dodaj recept" })
    await user.click(screen.getByRole("button", { name: "Recepti" }))
    // Nothing entered yet: leaving needs no question.
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument()
    expect(screen.getByRole("main")).toHaveFocus()

    await user.click(screen.getByRole("button", { name: "Dodaj recept" }))
    await user.type(await screen.findByLabelText("Naziv recepta"), "Čorba")
    await user.click(screen.getByRole("button", { name: "Recepti" }))
    expect(screen.getByRole("alertdialog", { name: "Napustiti formu bez čuvanja?" })).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Nastavi unos" }))
    expect(screen.getByLabelText("Naziv recepta")).toHaveValue("Čorba")
    expect(window.location.hash).toBe("#/novi-recept")

    await user.click(screen.getByRole("button", { name: "Odustani" }))
    await user.click(screen.getByRole("button", { name: "Da, napusti" }))
    expect(window.location.hash).toBe("#/")
    expect(screen.queryByLabelText("Naziv recepta")).not.toBeInTheDocument()
  })

  it("asks before the browser's back button leaves a changed form", async () => {
    const user = userEvent.setup()

    render(<SignedInApp />)
    await user.click(screen.getByRole("button", { name: "Dodaj recept" }))
    await user.type(await screen.findByLabelText("Naziv recepta"), "Čorba")

    window.history.replaceState(null, "", "#/")
    window.dispatchEvent(new PopStateEvent("popstate"))

    expect(await screen.findByRole("alertdialog", { name: "Napustiti formu bez čuvanja?" })).toBeInTheDocument()
    expect(window.location.hash).toBe("#/novi-recept")
    await user.click(screen.getByRole("button", { name: "Da, napusti" }))
    expect(window.location.hash).toBe("#/")
  })

  it("explains missing fields and invalid quantities before saving", async () => {
    const create = vi.fn()
    mutations["recipes:create"] = create
    const user = userEvent.setup()

    render(<SignedInApp />)
    await user.click(screen.getByRole("button", { name: "Dodaj recept" }))
    // Lazy screen: wait until its code has loaded.
    await screen.findByRole("heading", { name: "Dodaj recept" })
    await user.click(await screen.findByRole("button", { name: "Sačuvaj recept" }))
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
    // Lazy screen: wait until its code has loaded.
    await screen.findByRole("heading", { name: "Izmeni recept" })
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

  it("edits the recipe named in the address after the address changes to another recipe's form", async () => {
    const update = vi.fn((args: { id: string }) => Promise.resolve(args.id))
    mutations["recipes:update"] = update
    results["recipes:get:r1"] = detail
    results["recipes:get:r2"] = { ...detail, id: "r2", title: "Sarma", version: 7 }
    window.history.replaceState(null, "", "/#/recept/r1/izmena")
    const user = userEvent.setup()

    render(<SignedInApp />)
    expect(await screen.findByLabelText("Naziv recepta")).toHaveValue("Prebranac iz rerne")

    window.history.replaceState(null, "", "/#/recept/r2/izmena")
    act(() => {
      window.dispatchEvent(new HashChangeEvent("hashchange"))
    })

    await waitFor(() => expect(screen.getByLabelText("Naziv recepta")).toHaveValue("Sarma"))
    await user.click(screen.getByRole("button", { name: "Sačuvaj recept" }))

    expect(update).toHaveBeenCalledTimes(1)
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({ id: "r2", version: 7, recipe: expect.objectContaining({ title: "Sarma" }) }),
    )
    expect(await screen.findByRole("heading", { name: "Sarma" })).toBeInTheDocument()
  })

  it("refuses to save an edit form whose recipe is not the one in the address", async () => {
    const update = vi.fn(() => Promise.resolve("r1"))
    mutations["recipes:update"] = update
    const user = userEvent.setup()

    render(<RecipeForm initial={detail as RecipeDetailData} routeId="r2" onSaved={vi.fn()} onCancel={vi.fn()} />)
    await user.click(screen.getByRole("button", { name: "Sačuvaj recept" }))

    expect(screen.getByRole("alert")).toHaveTextContent("pripada drugom receptu")
    expect(update).not.toHaveBeenCalled()
  })

  it("deletes only after confirmation and returns to the list", async () => {
    const remove = vi.fn(() => Promise.resolve(null))
    mutations["recipes:remove"] = remove
    results["recipes:get:r1"] = detail
    const user = userEvent.setup()

    render(<SignedInApp />)
    await user.click(screen.getByRole("button", { name: "Prebranac iz rerne" }))
    await user.click(screen.getByRole("button", { name: "Obriši recept" }))
    const dialog = screen.getByRole("alertdialog", { name: "Trajno obrisati recept „Prebranac iz rerne“?" })
    // Deleting takes every member's favorites, menus, notes and cooking history with it; the warning says so.
    expect(dialog).toHaveTextContent(/omiljeni, jelovnici, beleške i istorija kuvanja/)
    // The safe choice is focused, so Enter never deletes by accident.
    expect(within(dialog).getByRole("button", { name: "Odustani" })).toHaveFocus()
    await user.keyboard("{Enter}")
    expect(remove).not.toHaveBeenCalled()
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Obriši recept" })).toHaveFocus()

    await user.click(screen.getByRole("button", { name: "Obriši recept" }))
    await user.click(screen.getByRole("button", { name: "Da, obriši" }))

    expect(remove).toHaveBeenCalledWith({ id: "r1" })
    // A deleted recipe no longer waits in "Sačuvani recepti" on this device.
    expect(offlineStore.removeOfflineRecipe).toHaveBeenCalledWith("r1")
    expect(await screen.findByRole("button", { name: "Dodaj recept" })).toBeInTheDocument()
    expect(screen.queryByRole("heading", { name: "Prebranac iz rerne" })).not.toBeInTheDocument()
  })

  it("hides edit and delete on someone else's recipe", async () => {
    results["recipes:get:r1"] = { ...detail, canEdit: false }

    render(<SignedInApp />)
    await userEvent.click(screen.getByRole("button", { name: "Prebranac iz rerne" }))

    expect(screen.queryByRole("button", { name: "Izmeni recept" })).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Obriši recept" })).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Ukloni recept (administrator)" })).not.toBeInTheDocument()
  })

  it("lets an administrator remove another member's recipe after confirmation", async () => {
    results["users:me"] = { displayName: "Ana", status: "ACTIVE", role: "ADMIN" }
    const adminRemove = vi.fn(() => Promise.resolve(null))
    const remove = vi.fn(() => Promise.resolve(null))
    mutations["recipes:adminRemove"] = adminRemove
    mutations["recipes:remove"] = remove
    results["recipes:get:r1"] = { ...detail, canEdit: false, canAdminRemove: true }
    const user = userEvent.setup()

    render(<SignedInApp />)
    await user.click(screen.getByRole("button", { name: "Prebranac iz rerne" }))
    expect(screen.queryByRole("button", { name: "Izmeni recept" })).not.toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Ukloni recept (administrator)" }))
    const dialog = screen.getByRole("alertdialog", { name: "Ukloniti tuđi recept „Prebranac iz rerne“?" })
    expect(dialog).toHaveTextContent("Recept je dodao/la Mira.")
    await user.click(within(dialog).getByRole("button", { name: "Odustani" }))
    expect(adminRemove).not.toHaveBeenCalled()

    await user.click(screen.getByRole("button", { name: "Ukloni recept (administrator)" }))
    await user.click(screen.getByRole("button", { name: "Da, ukloni" }))

    expect(adminRemove).toHaveBeenCalledWith({ id: "r1" })
    expect(remove).not.toHaveBeenCalled()
    expect(offlineStore.removeOfflineRecipe).toHaveBeenCalledWith("r1")
    expect(await screen.findByRole("button", { name: "Dodaj recept" })).toBeInTheDocument()
  })

  it("shows the server's message when an administrator cannot remove a recipe", async () => {
    results["users:me"] = { displayName: "Ana", status: "ACTIVE", role: "ADMIN" }
    mutations["recipes:adminRemove"] = vi.fn(() =>
      Promise.reject(new ConvexError({ code: "NOT_FOUND", message: "Recept ne postoji." })),
    )
    results["recipes:get:r1"] = { ...detail, canEdit: false, canAdminRemove: true }
    const user = userEvent.setup()

    render(<SignedInApp />)
    await user.click(screen.getByRole("button", { name: "Prebranac iz rerne" }))
    await user.click(screen.getByRole("button", { name: "Ukloni recept (administrator)" }))
    await user.click(screen.getByRole("button", { name: "Da, ukloni" }))

    expect(await screen.findByRole("alert")).toHaveTextContent("Recept ne postoji.")
    expect(screen.getByRole("heading", { name: "Prebranac iz rerne" })).toBeInTheDocument()
    expect(offlineStore.removeOfflineRecipe).not.toHaveBeenCalled()
  })

  it("shows the daily recipe limit from the server when saving a new recipe", async () => {
    mutations["recipes:create"] = vi.fn(() =>
      Promise.reject(
        new ConvexError({
          code: "RECIPE_LIMIT",
          message: "U poslednja 24 sata ste dodali 30 recepata, koliko je najviše dozvoljeno.",
        }),
      ),
    )
    const user = userEvent.setup()

    render(<SignedInApp />)
    await user.click(screen.getByRole("button", { name: "Dodaj recept" }))
    // Lazy screen: wait until its code has loaded.
    await screen.findByRole("heading", { name: "Dodaj recept" })
    await user.type(await screen.findByLabelText("Naziv recepta"), "Čorba")
    await user.selectOptions(screen.getByLabelText("Kategorija"), "c1")
    await user.click(screen.getByRole("button", { name: "+ Pasulj" }))
    await user.type(screen.getByLabelText("Korak 1"), "Skuvati.")
    await user.click(screen.getByRole("button", { name: "Sačuvaj recept" }))

    expect(await screen.findByRole("alert")).toHaveTextContent("najviše dozvoljeno")
    expect(screen.getByLabelText("Naziv recepta")).toHaveValue("Čorba")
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
    // The heart only toggles; it does not open the recipe like the rest of the card.
    expect(screen.queryByRole("heading", { name: "Prebranac iz rerne" })).not.toBeInTheDocument()
  })

  it("shows whom the recipe comes from on its card", () => {
    results["recipes:list"] = {
      items: [
        { ...summary, origin: "Baka Mila" },
        { ...summary, id: "r2", title: "Sarma", origin: null },
      ],
      hasMore: false,
    }

    render(<SignedInApp />)

    const cards = screen.getAllByRole("article")
    expect(within(cards[0]).getByText("Od: Baka Mila")).toBeInTheDocument()
    expect(within(cards[1]).queryByText(/^Od:/)).not.toBeInTheDocument()
  })

  it("opens the recipe from anywhere on the card, the photo included", async () => {
    results["recipes:get:r1"] = {
      ...summary,
      description: "",
      ownerName: "Bakina kuhinja",
      canEdit: false,
      version: 0,
      ingredients: [],
      steps: [],
    }

    render(<SignedInApp />)
    const card = screen.getByRole("article")
    expect(card).toHaveTextContent("2 h 30 min")
    await userEvent.click(card.querySelector(".recipe-photo")!)

    expect(screen.getByRole("heading", { name: "Prebranac iz rerne" })).toBeInTheDocument()
  })

  it("filters by category chip and applies sheet filters only on confirmation", async () => {
    const user = userEvent.setup()

    render(<SignedInApp />)
    await user.click(screen.getByRole("button", { name: "Glavno jelo" }))
    expect(queryArgs["recipes:list"]).toMatchObject({ categorySlug: "glavno-jelo" })

    await user.click(screen.getByRole("button", { name: "Filteri" }))
    const sheet = screen.getByRole("dialog", { name: "Filteri" })
    await user.click(within(sheet).getByRole("button", { name: "Srednje" }))
    await user.click(within(sheet).getByRole("button", { name: "Do 1 sat" }))
    await user.selectOptions(within(sheet).getByLabelText("Redosled"), "title")
    expect(queryArgs["recipes:list"]).toMatchObject({ difficulty: undefined, sort: "newest" })

    await user.click(within(sheet).getByRole("button", { name: "Prikaži recepte" }))

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    expect(queryArgs["recipes:list"]).toMatchObject({
      categorySlug: "glavno-jelo",
      difficulty: "MEDIUM",
      maxPrepTime: 60,
      sort: "title",
      offset: 0,
      limit: 24,
    })
    expect(screen.getByRole("button", { name: "Filteri, uključeno: 3" })).toBeInTheDocument()
  })

  it("keeps loading pages of 24 past a hundred recipes", async () => {
    const page = (offset: number, hasMore: boolean) => ({
      items: Array.from({ length: 24 }, (_, index) => ({
        ...(results["recipes:list"] as { items: object[] }).items[0],
        id: `p${offset + index}`,
        title: `Recept ${offset + index}`,
      })),
      hasMore,
    })
    for (const offset of [0, 24, 48, 72, 96]) results[`recipes:list@${offset}`] = page(offset, offset < 96)
    const user = userEvent.setup()

    render(<SignedInApp />)
    for (let click = 0; click < 4; click++) await user.click(screen.getByRole("button", { name: "Učitaj još" }))

    expect(queryArgs["recipes:list"]).toMatchObject({ offset: 96, limit: 24 })
    expect(screen.getByRole("button", { name: "Recept 119" })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Učitaj još" })).not.toBeInTheDocument()
    for (const offset of [0, 24, 48, 72, 96]) delete results[`recipes:list@${offset}`]
  })

  it("resets filters and closes the sheet without applying on Escape", async () => {
    const user = userEvent.setup()

    render(<SignedInApp />)
    await user.click(screen.getByRole("button", { name: "Filteri" }))
    await user.click(screen.getByRole("button", { name: "Teško" }))
    await user.keyboard("{Escape}")
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    expect(queryArgs["recipes:list"]).toMatchObject({ difficulty: undefined })

    await user.click(screen.getByRole("button", { name: "Filteri" }))
    await user.click(screen.getByRole("button", { name: "Do 30 min" }))
    await user.click(screen.getByRole("button", { name: "Poništi" }))
    await user.click(screen.getByRole("button", { name: "Prikaži recepte" }))
    expect(queryArgs["recipes:list"]).toMatchObject({ maxPrepTime: undefined, sort: "newest" })
    expect(screen.getByRole("button", { name: "Filteri" })).toBeInTheDocument()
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

  it("says when the server read only part of the collection", () => {
    results["users:me"] = { displayName: "Mira", status: "ACTIVE", role: "USER" }
    results["recipes:list"] = { items: [summary], hasMore: false, incomplete: true }

    render(<SignedInApp />)

    expect(screen.getByText(/pregledan samo deo kolekcije/)).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Prebranac iz rerne" })).toBeInTheDocument()
  })

  it("offers to search further when a page ended early without results", () => {
    results["users:me"] = { displayName: "Mira", status: "ACTIVE", role: "USER" }
    results["recipes:list"] = { items: [], hasMore: true, incomplete: false, cursor: { creationTime: 5 } }

    render(<SignedInApp />)

    expect(screen.getByText(/Pregledan je deo recepata/)).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Učitaj još" })).toBeInTheDocument()
    expect(screen.queryByText("Nema recepata za ovaj izbor")).not.toBeInTheDocument()
  })

  it("shows no notice when the whole collection was read", () => {
    results["users:me"] = { displayName: "Mira", status: "ACTIVE", role: "USER" }
    results["recipes:list"] = { items: [summary], hasMore: false, incomplete: false }

    render(<SignedInApp />)

    expect(screen.queryByText(/pregledan samo deo kolekcije/)).not.toBeInTheDocument()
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

  it("starts another recipe's page fresh when the address changes from one recipe to another", async () => {
    results["recipes:get:r2"] = {
      ...(results["recipes:get:r1"] as object),
      id: "r2",
      title: "Sarma",
      servings: 4,
      ingredients: [{ ingredientId: "i1", name: "Kupus", quantity: 1, unit: "kom", note: null, position: 1 }],
    }
    window.history.replaceState(null, "", "/#/recept/r1")
    const user = userEvent.setup()

    render(<SignedInApp />)
    await user.click(screen.getByRole("button", { name: "Više porcija" }))
    expect(screen.getByText("7 porcija")).toBeInTheDocument()

    window.history.replaceState(null, "", "/#/recept/r2")
    act(() => {
      window.dispatchEvent(new HashChangeEvent("hashchange"))
    })

    expect(await screen.findByRole("heading", { name: "Sarma" })).toBeInTheDocument()
    expect(screen.getByText("4 porcije")).toBeInTheDocument()
    expect(screen.getByText("Kupus").closest("li")).toHaveTextContent("1 kom")
  })

  it("writes navigation to the URL and follows the browser back button", async () => {
    render(<SignedInApp />)
    await userEvent.click(screen.getByRole("button", { name: "Prebranac iz rerne" }))
    expect(window.location.hash).toBe("#/recept/r1")

    window.history.replaceState(null, "", "/#/")
    window.dispatchEvent(new PopStateEvent("popstate"))

    expect(await screen.findByRole("heading", { name: /Šta kuvamo danas/ })).toBeInTheDocument()
  })
})

describe("new version", () => {
  beforeEach(() => {
    results["users:me"] = { displayName: "Mira", status: "ACTIVE", role: "USER" }
    results["ingredients:list"] = []
  })

  it("shows no banner while the running version is current", () => {
    render(<SignedInApp />)

    expect(screen.queryByRole("button", { name: "Osveži" })).not.toBeInTheDocument()
  })

  it("offers a reload once a newer version is live", () => {
    newVersion.available = true

    render(<SignedInApp />)

    expect(screen.getByRole("status")).toHaveTextContent("Nova verzija je dostupna")
    expect(screen.getByRole("button", { name: "Osveži" })).toBeInTheDocument()
  })

  it("hides the banner inside the recipe form so typed text is not lost", async () => {
    newVersion.available = true
    const user = userEvent.setup()

    render(<SignedInApp />)
    await user.click(screen.getByRole("button", { name: "Dodaj recept" }))
    await screen.findByRole("heading", { name: "Dodaj recept" })

    expect(screen.queryByRole("button", { name: "Osveži" })).not.toBeInTheDocument()
  })
})

const DAY_MS = 24 * 60 * 60 * 1000

describe("cooking helpers", () => {
  beforeEach(() => {
    results["shares:active"] = null
    results["users:me"] = { displayName: "Mira", status: "ACTIVE", role: "USER" }
    results["recipes:get:r1"] = {
      ...summary,
      description: null,
      ownerName: "Bakina kuhinja",
      canEdit: false,
      version: 0,
      ingredients: [
        { ingredientId: "i1", name: "Pasulj", quantity: 500, unit: "g", note: null, position: 1 },
        { ingredientId: "i2", name: "Luk", quantity: 1.5, unit: "kom", note: "crni", position: 2 },
      ],
      steps: [
        { position: 1, instruction: "Skuvati pasulj." },
        { position: 2, instruction: "Zapeći u rerni." },
      ],
    }
    window.history.replaceState(null, "", "/#/recept/r1")
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    Reflect.deleteProperty(navigator, "wakeLock")
    Reflect.deleteProperty(navigator, "share")
    Reflect.deleteProperty(navigator, "clipboard")
  })

  it("recalculates amounts for a different number of servings and resets them", async () => {
    const user = userEvent.setup()
    render(<SignedInApp />)

    expect(screen.getByText("6 porcija")).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Više porcija" }))
    await user.click(screen.getByRole("button", { name: "Više porcija" }))
    await user.click(screen.getByRole("button", { name: "Više porcija" }))

    expect(screen.getByText("9 porcija")).toBeInTheDocument()
    expect(screen.getByText("Pasulj").closest("li")).toHaveTextContent("750 g")
    expect(screen.getByText("Luk").closest("li")).toHaveTextContent("2,25 kom")

    await user.click(screen.getByRole("button", { name: "Vrati" }))
    expect(screen.getByText("Pasulj").closest("li")).toHaveTextContent("500 g")
  })

  it("never goes below one serving", async () => {
    results["recipes:get:r1"] = { ...(results["recipes:get:r1"] as object), servings: 2 }
    const user = userEvent.setup()
    render(<SignedInApp />)

    await user.click(screen.getByRole("button", { name: "Manje porcija" }))

    expect(screen.getByText("1 porcija")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Manje porcija" })).toBeDisabled()
    expect(screen.getByText("Pasulj").closest("li")).toHaveTextContent("250 g")
  })

  it("ticks ingredients and finished steps", async () => {
    const user = userEvent.setup()
    render(<SignedInApp />)

    await user.click(screen.getByText("Pasulj"))
    await user.click(screen.getByRole("checkbox", { name: "Korak 2 je gotov" }))

    expect(screen.getByText("Pasulj").closest("li")).toHaveClass("is-ticked")
    expect(screen.getByText("Zapeći u rerni.").closest("li")).toHaveClass("is-ticked")
    expect(screen.getByText("Skuvati pasulj.").closest("li")).not.toHaveClass("is-ticked")
  })

  it("walks through the ingredients and steps in cooking mode", async () => {
    const user = userEvent.setup()
    render(<SignedInApp />)

    await user.click(screen.getByRole("button", { name: "Kuvaj korak po korak" }))
    const cooking = await screen.findByRole("dialog", { name: "Kuvanje: Prebranac iz rerne" })
    expect(within(cooking).getByRole("heading", { name: "Pripremite sastojke" })).toBeInTheDocument()
    expect(within(cooking).getByText("Luk").closest("li")).toHaveTextContent("1,5 kom")

    await user.click(within(cooking).getByRole("button", { name: "Počni" }))
    expect(within(cooking).getByRole("heading", { name: "Korak 1 od 2" })).toBeInTheDocument()
    expect(within(cooking).getByText("Skuvati pasulj.")).toBeInTheDocument()

    await user.keyboard("{ArrowRight}")
    expect(within(cooking).getByText("Zapeći u rerni.")).toBeInTheDocument()

    await user.click(within(cooking).getByRole("button", { name: "Gotovo" }))
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  })

  it("closes cooking mode with Escape", async () => {
    const user = userEvent.setup()
    render(<SignedInApp />)

    await user.click(screen.getByRole("button", { name: "Kuvaj korak po korak" }))
    await screen.findByRole("dialog")
    await user.keyboard("{Escape}")

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  })

  // A phone: wake lock available and a touch screen as the main input.
  function phone(request: () => Promise<unknown>) {
    Object.defineProperty(navigator, "wakeLock", { value: { request }, configurable: true })
    vi.stubGlobal(
      "matchMedia",
      vi.fn((query: string) => ({ matches: query === "(pointer: coarse)", media: query })),
    )
  }

  it("keeps the screen on while asked and lets it go again", async () => {
    const release = vi.fn(() => Promise.resolve())
    const request = vi.fn(() => Promise.resolve({ release }))
    phone(request)
    const user = userEvent.setup()
    render(<SignedInApp />)

    await user.click(screen.getByRole("button", { name: "Ne gasi ekran" }))
    expect(request).toHaveBeenCalledWith("screen")
    expect(screen.getByRole("button", { name: "Ekran ostaje upaljen" })).toHaveAttribute("aria-pressed", "true")

    await user.click(screen.getByRole("button", { name: "Ekran ostaje upaljen" }))
    expect(release).toHaveBeenCalled()
  })

  it("hides the screen-on option where the browser cannot do it", () => {
    render(<SignedInApp />)

    expect(screen.queryByRole("button", { name: "Ne gasi ekran" })).not.toBeInTheDocument()
  })

  it("hides the screen-on option on a computer even where the browser could do it", () => {
    Object.defineProperty(navigator, "wakeLock", { value: { request: vi.fn() }, configurable: true })
    vi.stubGlobal(
      "matchMedia",
      vi.fn((query: string) => ({ matches: false, media: query })),
    )
    render(<SignedInApp />)

    expect(screen.queryByRole("button", { name: "Ne gasi ekran" })).not.toBeInTheDocument()
  })

  const LINK = /#\/deljeno\/r1\/([A-Za-z0-9_-]{22})$/

  it("shares in one tap a link that also opens without an account", async () => {
    const share = vi.fn((_data: { url: string }) => Promise.resolve())
    Object.defineProperty(navigator, "share", { value: share, configurable: true })
    const create = vi.fn((_args: { token: string }) => Promise.resolve())
    mutations["shares:create"] = create
    render(<SignedInApp />)

    await userEvent.click(screen.getByRole("button", { name: "Podeli" }))

    expect(share).toHaveBeenCalledWith({
      title: "Prebranac iz rerne",
      text: "Recept: Prebranac iz rerne",
      url: expect.stringMatching(LINK),
    })
    const token = LINK.exec(share.mock.calls[0][0].url)![1]
    expect(create).toHaveBeenCalledWith({ recipeId: "r1", token, mode: "create" })
    expect(await screen.findByText("Link je podeljen. Otvara se i bez naloga i važi 30 dana.")).toBeInTheDocument()
  })

  it("opens the share menu without waiting for the server", async () => {
    const share = vi.fn(() => Promise.resolve())
    Object.defineProperty(navigator, "share", { value: share, configurable: true })
    let finish = () => {}
    mutations["shares:create"] = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)))
    render(<SignedInApp />)

    await userEvent.click(screen.getByRole("button", { name: "Podeli" }))

    expect(share).toHaveBeenCalled()
    expect(await screen.findByText("Link se čuva, ne zatvarajte recept…")).toBeInTheDocument()
    await act(async () => finish())
    expect(await screen.findByText(/važi 30 dana/)).toBeInTheDocument()
  })

  it("copies the link where there is no share menu", async () => {
    const writeText = vi.fn(() => Promise.resolve())
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true })
    render(<SignedInApp />)

    await userEvent.click(screen.getByRole("button", { name: "Podeli" }))

    expect(writeText).toHaveBeenCalledWith(expect.stringMatching(LINK))
    expect(await screen.findByText(/^Link do recepta je kopiran\./)).toBeInTheDocument()
  })

  it("shows the link itself when it can be neither shared nor copied", async () => {
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: () => Promise.reject(new Error("denied")) },
      configurable: true,
    })
    render(<SignedInApp />)

    await userEvent.click(screen.getByRole("button", { name: "Podeli" }))

    expect(await screen.findByText(/Kopirajte ovaj link: http.*#\/deljeno\/r1\//)).toBeInTheDocument()
  })

  it("waits for the active link before sharing and then copies that same link", async () => {
    const writeText = vi.fn(() => Promise.resolve())
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true })
    const create = vi.fn(() => Promise.resolve())
    mutations["shares:create"] = create
    results["shares:active"] = undefined
    const { rerender } = render(<SignedInApp />)
    const button = screen.getByRole("button", { name: "Podeli" })
    expect(button).toBeDisabled()
    await userEvent.click(button)
    expect(writeText).not.toHaveBeenCalled()
    expect(create).not.toHaveBeenCalled()

    const token = "abcdefghijklmnopqrst_1"
    results["shares:active"] = { token, expiresAt: Date.now() + 20 * DAY_MS, canStop: false }
    rerender(<SignedInApp />)
    await userEvent.click(screen.getByRole("button", { name: "Podeli" }))
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining(token))
    expect(create).toHaveBeenCalledExactlyOnceWith({ recipeId: "r1", token, mode: "renew" })
  })

  it("saves a new link at the tap, before the share menu closes", async () => {
    const order: string[] = []
    const share = vi.fn(() => {
      order.push("menu")
      return new Promise<void>(() => {})
    })
    Object.defineProperty(navigator, "share", { value: share, configurable: true })
    mutations["shares:create"] = vi.fn(() => {
      order.push("save")
      return Promise.resolve()
    })
    render(<SignedInApp />)

    await userEvent.click(screen.getByRole("button", { name: "Podeli" }))

    expect(order).toEqual(["save", "menu"])
  })

  it.each([
    ["has less than a week left", 14],
    ["expired while the recipe stayed open", 21],
  ])("saves a new link at the tap when the old one %s", async (_reason, days) => {
    const start = Date.now()
    const old = "abcdefghijklmnopqrst_1"
    results["shares:active"] = { token: old, expiresAt: start + 20 * DAY_MS, canStop: true }
    const share = vi.fn((_data: { url: string }) => Promise.resolve())
    Object.defineProperty(navigator, "share", { value: share, configurable: true })
    const create = vi.fn((_args: { token: string; mode: string }) => Promise.resolve())
    mutations["shares:create"] = create
    render(<SignedInApp />)
    const user = userEvent.setup()
    const menuClosed = () => screen.findByText(/važi 30 dana/)

    await user.click(screen.getByRole("button", { name: "Podeli" }))
    expect(LINK.exec(share.mock.calls[0][0].url)![1]).toBe(old)
    expect(create).toHaveBeenLastCalledWith({ recipeId: "r1", token: old, mode: "renew" })

    await menuClosed()

    // The query result stays the same; only time passes.
    vi.spyOn(Date, "now").mockReturnValue(start + days * DAY_MS)
    // The app may be closed once the menu opened: the link sent must not need anything after it.
    let close = () => {}
    share.mockImplementation(() => new Promise<void>((resolve) => (close = resolve)))
    await user.click(screen.getByRole("button", { name: "Podeli" }))

    const token = LINK.exec(share.mock.calls[1][0].url)![1]
    expect(token).not.toBe(old)
    expect(create).toHaveBeenLastCalledWith({ recipeId: "r1", token, mode: "create" })
    await act(async () => close())
    expect(await menuClosed()).toBeInTheDocument()
    expect(create).toHaveBeenCalledTimes(2)
  })

  it("says when a working link could not be extended", async () => {
    results["shares:active"] = {
      token: "abcdefghijklmnopqrst_1",
      expiresAt: Date.now() + 20 * DAY_MS,
      canStop: false,
    }
    Object.defineProperty(navigator, "share", { value: () => Promise.resolve(), configurable: true })
    mutations["shares:create"] = vi.fn(() =>
      Promise.reject(new ConvexError({ code: "CONFLICT", message: "Link više ne važi. Podelite recept ponovo." })),
    )
    render(<SignedInApp />)

    await userEvent.click(screen.getByRole("button", { name: "Podeli" }))

    expect(await screen.findByRole("alert")).toHaveTextContent("Link nije produžen. Link više ne važi.")
    expect(screen.getByRole("button", { name: "Podeli" })).toBeEnabled()
  })

  it.each([true, false])("falls back to the same link when sharing is denied (clipboard: %s)", async (canCopy) => {
    const share = vi.fn((_data: { url: string }) => Promise.reject(new DOMException("denied", "NotAllowedError")))
    const writeText = vi.fn(() => (canCopy ? Promise.resolve() : Promise.reject(new Error("denied"))))
    Object.defineProperty(navigator, "share", { value: share, configurable: true })
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true })
    render(<SignedInApp />)

    await userEvent.click(screen.getByRole("button", { name: "Podeli" }))

    const { url } = share.mock.calls[0][0]
    expect(url).toMatch(LINK)
    expect(writeText).toHaveBeenCalledExactlyOnceWith(url)
    const message = canCopy ? "Link do recepta je kopiran." : `Kopirajte ovaj link: ${url}`
    expect(await screen.findByText(`${message} Otvara se i bez naloga i važi 30 dana.`)).toBeInTheDocument()
  })

  it.each([false, true])("says nothing when the share menu is closed (existing link: %s)", async (existing) => {
    if (existing)
      results["shares:active"] = {
        token: "abcdefghijklmnopqrst_1",
        expiresAt: Date.now() + 20 * DAY_MS,
        canStop: false,
      }
    const create = vi.fn(() => Promise.resolve())
    mutations["shares:create"] = create
    const share = vi.fn(() => Promise.reject(new DOMException("closed", "AbortError")))
    const writeText = vi.fn()
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true })
    Object.defineProperty(navigator, "share", { value: share, configurable: true })
    render(<SignedInApp />)

    await userEvent.click(screen.getByRole("button", { name: "Podeli" }))

    expect(share).toHaveBeenCalled()
    expect(writeText).not.toHaveBeenCalled()
    // A working link is not extended; a new one was already saved at the tap.
    expect(create).toHaveBeenCalledTimes(existing ? 0 : 1)
    expect(screen.queryByText(/važi 30 dana/)).not.toBeInTheDocument()
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Podeli" })).toBeEnabled()
  })

  it("warns that the link does not work when the server refuses it", async () => {
    Object.defineProperty(navigator, "share", { value: () => Promise.resolve(), configurable: true })
    mutations["shares:create"] = vi.fn(() =>
      Promise.reject(new ConvexError({ code: "NOT_FOUND", message: "Recept ne postoji." })),
    )
    render(<SignedInApp />)

    await userEvent.click(screen.getByRole("button", { name: "Podeli" }))

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Link nije sačuvan i ne otvara se bez naloga. Recept ne postoji.",
    )
    expect(screen.queryByText(/važi 30 dana/)).not.toBeInTheDocument()
  })

  it("sends the working link again and lets it be stopped", async () => {
    const share = vi.fn(() => Promise.resolve())
    Object.defineProperty(navigator, "share", { value: share, configurable: true })
    const create = vi.fn(() => Promise.resolve())
    const stop = vi.fn(() => Promise.resolve({ stillShared: false }))
    mutations["shares:create"] = create
    mutations["shares:stop"] = stop
    const token = "abcdefghijklmnopqrst_1"
    // A fixed clock: the link must still work on the day this test runs.
    vi.spyOn(Date, "now").mockReturnValue(new Date(2026, 11, 18, 12).getTime())
    results["shares:active"] = { token, expiresAt: new Date(2027, 0, 17, 12).getTime(), canStop: true }
    const user = userEvent.setup()
    render(<SignedInApp />)

    expect(screen.getByText(/otvara i bez naloga, do 17\. jan\. 2027\./)).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Podeli" }))
    expect(share).toHaveBeenCalledWith(expect.objectContaining({ url: expect.stringContaining(token) }))
    expect(create).toHaveBeenCalledWith({ recipeId: "r1", token, mode: "renew" })

    await user.click(screen.getByRole("button", { name: "Prekini deljenje" }))
    expect(stop).toHaveBeenCalledWith({ recipeId: "r1" })
    expect(await screen.findByText(/Deljenje je prekinuto/)).toBeInTheDocument()
  })

  it("blocks sharing while the server is stopping the link", async () => {
    const share = vi.fn(() => Promise.resolve())
    Object.defineProperty(navigator, "share", { value: share, configurable: true })
    const create = vi.fn(() => Promise.resolve())
    mutations["shares:create"] = create
    let finish!: (result: { stillShared: boolean }) => void
    const pending = new Promise<{ stillShared: boolean }>((resolve) => (finish = resolve))
    const stop = vi.fn(() => pending)
    mutations["shares:stop"] = stop
    results["shares:active"] = { token: "abcdefghijklmnopqrst_1", expiresAt: Date.now() + 30 * 86400000, canStop: true }
    const user = userEvent.setup()
    render(<SignedInApp />)

    const button = screen.getByRole("button", { name: "Podeli" })
    expect(button).toBeEnabled()
    await user.click(screen.getByRole("button", { name: "Prekini deljenje" }))
    expect(stop).toHaveBeenCalledWith({ recipeId: "r1" })
    expect(button).toBeDisabled()
    await user.click(button)
    expect(share).not.toHaveBeenCalled()
    expect(create).not.toHaveBeenCalled()

    results["shares:active"] = null
    await act(async () => finish({ stillShared: false }))
    expect(screen.getByText(/Deljenje je prekinuto/)).toBeInTheDocument()
    expect(button).toBeEnabled()
  })

  it("says when another member's link still opens the recipe", async () => {
    mutations["shares:stop"] = vi.fn(() => Promise.resolve({ stillShared: true }))
    results["shares:active"] = { token: "abcdefghijklmnopqrst_1", expiresAt: Date.now() + 1000, canStop: true }
    render(<SignedInApp />)

    await userEvent.click(screen.getByRole("button", { name: "Prekini deljenje" }))

    expect(await screen.findByText(/i dalje podeljen linkom drugog člana/)).toBeInTheDocument()
  })

  it("does not offer stopping to a member who may not", () => {
    results["shares:active"] = { token: "abcdefghijklmnopqrst_1", expiresAt: Date.now() + 1000, canStop: false }

    render(<SignedInApp />)

    expect(screen.getByText(/Recept je podeljen linkom/)).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Prekini deljenje" })).not.toBeInTheDocument()
  })

  it("sends the members' address without the internet, because no link can be saved", async () => {
    results["shares:active"] = undefined
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false)
    const share = vi.fn(() => Promise.resolve())
    Object.defineProperty(navigator, "share", { value: share, configurable: true })
    const create = vi.fn(() => Promise.resolve())
    mutations["shares:create"] = create
    render(<SignedInApp />)

    await userEvent.click(screen.getByRole("button", { name: "Podeli" }))

    expect(share).toHaveBeenCalledWith(expect.objectContaining({ url: expect.stringMatching(/#\/recept\/r1$/) }))
    expect(create).not.toHaveBeenCalled()
    expect(await screen.findByText(/otvaraju samo članovi sa nalogom/)).toBeInTheDocument()
  })
})

describe("a shared link", () => {
  const TOKEN = "abcdefghijklmnopqrst_1"
  const recipe = {
    title: "Bakina sarma",
    origin: "Baka Mila",
    category: "Glavno jelo",
    description: "Za slavu.",
    prepTimeMinutes: 150,
    servings: 6,
    difficulty: "EASY",
    imageUrl: null,
    ingredients: [{ name: "Kupus", quantity: 2, unit: "kg", note: null, position: 1 }],
    steps: [{ position: 1, instruction: "Kuvati 40 minuta." }],
  }
  const app = <App convexUrl="https://test.convex.cloud" clerkPublishableKey="pk_test_x" />

  beforeEach(() => {
    session.state = "signed-out"
    setMemberDevice(false)
    results["shares:open"] = recipe
    window.history.replaceState(null, "", `/#/deljeno/r1/${TOKEN}`)
  })

  it("shows the recipe without an account, for reading only", async () => {
    const user = userEvent.setup()
    render(app)

    expect(queryArgs["shares:open"]).toEqual({ token: TOKEN })
    expect(screen.getByRole("heading", { level: 1, name: "Bakina sarma" })).toBeInTheDocument()
    expect(screen.getByText("Od: Baka Mila")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Kuvaj korak po korak" })).toBeEnabled()
    await user.click(screen.getByRole("button", { name: "Više porcija" }))
    expect(screen.getByText("7 porcija")).toBeInTheDocument()
    for (const name of [/omiljene/, "U jelovnik", "Podeli", "Na spisak za kupovinu", "Nazad", /Izmeni/, /Obriši/])
      expect(screen.queryByRole("button", { name })).not.toBeInTheDocument()
    expect(screen.queryByText(/Bez interneta/)).not.toBeInTheDocument()
    expect(screen.queryByText("prijava")).not.toBeInTheDocument()
    // No member query runs for a visitor.
    expect(Object.keys(queryArgs)).toEqual(["shares:open"])
  })

  it("explains a link that no longer works", () => {
    results["shares:open"] = null

    render(app)

    expect(screen.getByRole("heading", { name: "Recept više nije dostupan" })).toBeInTheDocument()
    expect(screen.getByRole("link", { name: /Prijavite se/ })).toHaveAttribute("href", "#/recept/r1")
  })

  it("leads a member to sign-in and remembers the recipe", async () => {
    render(app)

    act(() => {
      window.location.hash = "#/recept/r1"
      window.dispatchEvent(new HashChangeEvent("hashchange"))
    })

    expect(await screen.findByText("prijava")).toBeInTheDocument()
    expect(sessionStorage.getItem("bakini-recepti:requested-screen")).toBe("#/recept/r1")
  })

  it("opens the recipe in the app on a member's device", async () => {
    localStorage.setItem("bakini-recepti:member", "yes")
    session.state = "signed-in"
    results["users:me"] = { id: "u1", displayName: "Mira", status: "ACTIVE", role: "USER" }
    results["recipes:get:r1"] = {
      ...summary,
      description: null,
      ownerName: "Mira",
      canEdit: true,
      version: 0,
      ingredients: [],
      steps: [],
    }

    render(app)

    expect(screen.getByRole("heading", { name: "Prebranac iz rerne" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Izmeni recept" })).toBeInTheDocument()
    expect(queryArgs["shares:open"]).toBeUndefined()
  })

  it("falls back to the shared recipe when the member's session has ended", async () => {
    localStorage.setItem("bakini-recepti:member", "yes")

    render(app)

    expect(await screen.findByRole("heading", { name: "Bakina sarma" })).toBeInTheDocument()
    expect(screen.queryByText("prijava")).not.toBeInTheDocument()
    expect(localStorage.getItem("bakini-recepti:member")).toBeNull()
    // The recipes saved by that member do not stay for whoever uses the device next.
    expect(offlineStore.clearOfflineData).toHaveBeenCalled()
  })

  it("keeps the saved recipes when the session cannot be checked without the internet", async () => {
    localStorage.setItem("bakini-recepti:member", "yes")
    // The connection drops right after the app started.
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false).mockReturnValueOnce(true)

    render(app)

    expect(await screen.findByRole("heading", { name: "Bakina sarma" })).toBeInTheDocument()
    expect(offlineStore.clearOfflineData).not.toHaveBeenCalled()
  })

  it("opens the recipe in the signed-in app when a link is opened in its tab without storage", async () => {
    const blocked = () => {
      throw new DOMException("blocked", "SecurityError")
    }
    vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked, removeItem: blocked, clear: () => {} })
    onTestFinished(() => void vi.unstubAllGlobals())
    session.state = "signed-in"
    results["users:me"] = { id: "u1", displayName: "Mira", status: "ACTIVE", role: "USER" }
    results["recipes:get:r1"] = { ...summary, ...recipe, title: "Sarma u aplikaciji", category: null, version: 0 }
    window.history.replaceState(null, "", "/#/nalog")
    render(app)

    act(() => {
      window.history.replaceState(null, "", `/#/deljeno/r1/${TOKEN}`)
      window.dispatchEvent(new HashChangeEvent("hashchange"))
    })

    expect(await screen.findByRole("heading", { name: "Sarma u aplikaciji" })).toBeInTheDocument()
    expect(screen.queryByRole("link", { name: /Prijavite se/ })).not.toBeInTheDocument()
  })

  it("leads to sign-in also when the page was opened before the connection came back", async () => {
    const onLine = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false)
    render(app)
    onLine.mockReturnValue(true)

    act(() => {
      window.location.hash = "#/recept/r1"
      window.dispatchEvent(new HashChangeEvent("hashchange"))
    })

    expect(await screen.findByText("prijava")).toBeInTheDocument()
  })

  it("remembers a member's device only while the account is approved", () => {
    results["users:me"] = { id: "u1", displayName: "Mira", status: "ACTIVE", role: "USER" }
    const { unmount } = render(<SignedInApp />)
    expect(localStorage.getItem("bakini-recepti:member")).toBe("yes")
    unmount()

    results["users:me"] = { id: "u1", displayName: "Mira", status: "DISABLED", role: "USER" }
    render(<SignedInApp />)
    expect(localStorage.getItem("bakini-recepti:member")).toBeNull()
  })

  it("waits for the connection instead of showing the offline app", () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false)
    delete results["shares:open"]

    render(app)

    expect(screen.getByRole("status")).toHaveTextContent("Recept će se otvoriti kada se veza vrati.")
  })
})

describe("surprise, new recipes and timers", () => {
  const detail = {
    ...summary,
    description: null,
    ownerName: "Bakina kuhinja",
    canEdit: false,
    version: 0,
    ingredients: [],
    steps: [{ position: 1, instruction: "Mutiti 30 sekundi, pa peći 40 minuta." }],
  }

  beforeEach(() => {
    results["users:me"] = { displayName: "Mira", status: "ACTIVE", role: "USER" }
    results["recipes:get:r1"] = detail
    localStorage.clear()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    localStorage.clear()
  })

  it("opens a random recipe", async () => {
    results["recipes:random"] = "r1"
    render(<SignedInApp />)

    await userEvent.click(screen.getByRole("button", { name: "Iznenadi me" }))

    expect(await screen.findByRole("heading", { name: "Prebranac iz rerne" })).toBeInTheDocument()
    expect(window.location.hash).toBe("#/recept/r1")
  })

  it("explains an empty collection instead of opening nothing", async () => {
    results["recipes:random"] = null
    render(<SignedInApp />)

    await userEvent.click(screen.getByRole("button", { name: "Iznenadi me" }))

    expect(await screen.findByRole("alert")).toHaveTextContent("Još nema recepata.")
  })

  it("marks recipes added by others since the previous visit", () => {
    localStorage.setItem("lastVisitAt", "0")
    results["recipes:list"] = {
      items: [
        { ...summary, id: "r1", createdAt: 5, isMine: false },
        { ...summary, id: "r2", title: "Moja pita", createdAt: 5, isMine: true },
      ],
      hasMore: false,
    }

    render(<SignedInApp />)

    const cards = screen.getAllByRole("article")
    expect(within(cards[0]).getByText("Novo")).toBeInTheDocument()
    expect(within(cards[1]).queryByText("Novo")).not.toBeInTheDocument()
    expect(localStorage.getItem("lastVisitAt")).not.toBe("0")
  })

  it("marks nothing as new on the first visit", () => {
    render(<SignedInApp />)

    expect(screen.queryByText("Novo")).not.toBeInTheDocument()
  })

  it("starts a timer from a step without ticking the step and rings when it ends", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const vibrate = vi.fn()
    Object.defineProperty(navigator, "vibrate", { value: vibrate, configurable: true })
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    window.history.replaceState(null, "", "/#/recept/r1")
    render(<SignedInApp />)

    await user.click(screen.getByRole("button", { name: "Pokreni tajmer: 30 sekundi" }))

    const timers = screen.getByRole("list", { name: "Tajmeri" })
    expect(within(timers).getByRole("timer")).toHaveTextContent("00:30")
    expect(screen.getByText(/Mutiti/).closest("li")).not.toHaveClass("is-ticked")

    await act(async () => {
      await vi.advanceTimersByTimeAsync(31_000)
    })
    expect(within(timers).getByRole("alert")).toHaveTextContent("Isteklo!")
    expect(vibrate).toHaveBeenCalled()

    await user.click(within(timers).getByRole("button", { name: /U redu/ }))
    expect(screen.queryByRole("list", { name: "Tajmeri" })).not.toBeInTheDocument()
    Reflect.deleteProperty(navigator, "vibrate")
  })

  it("stops a running timer", async () => {
    window.history.replaceState(null, "", "/#/recept/r1")
    const user = userEvent.setup()
    render(<SignedInApp />)

    await user.click(screen.getByRole("button", { name: "Pokreni tajmer: 40 minuta" }))
    expect(screen.getByRole("timer")).toHaveTextContent("40:00")
    await user.click(screen.getByRole("button", { name: /Zaustavi tajmer/ }))

    expect(screen.queryByRole("timer")).not.toBeInTheDocument()
  })

  it("starts each duration once, shows its time left and folds the other timers away", async () => {
    window.history.replaceState(null, "", "/#/recept/r1")
    const user = userEvent.setup()
    render(<SignedInApp />)

    await user.click(screen.getByRole("button", { name: "Pokreni tajmer: 40 minuta" }))
    const running = screen.getByRole("button", { name: "Tajmer 40 minuta već radi: 40:00" })
    expect(screen.getByRole("list", { name: "Tajmeri" })).toHaveTextContent("Korak 1 · 40 minuta")

    // The second timer ends first, so it is the one shown; the other waits behind a toggle.
    await user.click(screen.getByRole("button", { name: "Pokreni tajmer: 30 sekundi" }))
    const timers = screen.getByRole("list", { name: "Tajmeri" })
    expect(within(timers).getAllByRole("listitem")).toHaveLength(1)
    expect(timers).toHaveTextContent("Korak 1 · 30 sekundi")
    expect(screen.getByRole("button", { name: "+ još 1 tajmer" })).toHaveAttribute("aria-expanded", "false")

    // Asking for the hidden timer again starts nothing new: the panel unfolds and highlights it.
    await user.click(running)
    expect(within(timers).getAllByRole("listitem")).toHaveLength(2)
    expect(within(timers).getAllByRole("listitem")[1]).toHaveClass("is-flashed")
    expect(screen.getByRole("button", { name: "Prikaži samo prvi" })).toHaveAttribute("aria-expanded", "true")
  })

  it("runs at most five timers at once", async () => {
    results["recipes:get:r1"] = {
      ...detail,
      steps: [{ position: 1, instruction: "Redom: 2 minuta, 3 minuta, 4 minuta, 5 minuta, 6 minuta i 7 minuta." }],
    }
    window.history.replaceState(null, "", "/#/recept/r1")
    const user = userEvent.setup()
    render(<SignedInApp />)

    for (const minutes of [2, 3, 4, 5, 6, 7])
      await user.click(screen.getByRole("button", { name: `Pokreni tajmer: ${minutes} minuta` }))

    expect(screen.getByText(/Najviše 5 tajmera istovremeno/)).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Pokreni tajmer: 7 minuta" })).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "+ još 4 tajmera" }))
    expect(screen.getAllByRole("timer")).toHaveLength(5)
  })

  it("prints the recipe", async () => {
    const print = vi.fn()
    vi.stubGlobal("print", print)
    window.history.replaceState(null, "", "/#/recept/r1")
    render(<SignedInApp />)

    await userEvent.click(screen.getByRole("button", { name: "Štampaj" }))

    expect(print).toHaveBeenCalled()
  })
})

describe("ingredient suggestions", () => {
  beforeEach(() => {
    results["users:me"] = { displayName: "Mira", status: "ACTIVE", role: "USER" }
    results["ingredients:list"] = Array.from({ length: 14 }, (_, index) => ({
      id: `i${index}`,
      name: `Sastojak ${String(index).padStart(2, "0")}`,
    }))
  })

  it("shows a short row before typing and the rest through the search", async () => {
    const user = userEvent.setup()
    window.history.replaceState(null, "", "/#/novi-recept")
    render(<SignedInApp />)

    await screen.findByRole("heading", { name: "Dodaj recept" })
    expect(screen.getAllByRole("button", { name: /^\+ Sastojak/ })).toHaveLength(10)
    expect(screen.getByText("Za ostale sastojke počnite da kucate naziv.")).toBeInTheDocument()

    await user.type(screen.getByLabelText("Pretraga sastojaka"), "13")
    expect(screen.getByRole("button", { name: "+ Sastojak 13" })).toBeInTheDocument()
    expect(screen.queryByText("Za ostale sastojke počnite da kucate naziv.")).not.toBeInTheDocument()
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

async function openAdmin(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: /^Moj nalog/ }))
  await user.click(screen.getByRole("menuitem", { name: /Administracija/ }))
  // Lazy screen: wait until its code has loaded.
  await screen.findByRole("heading", { name: "Administracija" })
}

describe("administration", () => {
  const users = {
    activeAdmins: 1,
    maxActiveAdmins: 2,
    pending: 1,
    users: [
      { id: "u2", email: "zoran@example.test", displayName: "Zoran", role: "USER", status: "PENDING", isSelf: false },
      { id: "u1", email: "ana@example.test", displayName: "Ana", role: "ADMIN", status: "ACTIVE", isSelf: true },
      { id: "u3", email: "mira@example.test", displayName: "Mira", role: "USER", status: "ACTIVE", isSelf: false },
    ],
  }

  beforeEach(() => {
    results["users:me"] = { displayName: "Ana", status: "ACTIVE", role: "ADMIN" }
    results["adminUsers:list"] = users
    results["catalogAdmin:categories"] = [
      { id: "c1", name: "Glavno jelo", slug: "glavno-jelo", active: true, displayOrder: 10 },
    ]
    results["ingredients:list"] = [{ id: "i1", name: "Pasulj" }]
  })

  it("offers administration with pending approvals only to administrators", async () => {
    const user = userEvent.setup()
    const { unmount } = render(<SignedInApp />)
    await user.click(screen.getByRole("button", { name: /^Moj nalog/ }))
    expect(screen.getByRole("menuitem", { name: /Administracija/ })).toHaveTextContent("1")
    // Phones reach the account through the bottom navigation, which shows the same count.
    expect(screen.getByRole("button", { name: "Nalog, čeka odobrenje: 1" })).toBeInTheDocument()
    unmount()

    results["users:me"] = { displayName: "Mira", status: "ACTIVE", role: "USER" }
    render(<SignedInApp />)
    await user.click(screen.getByRole("button", { name: /^Moj nalog/ }))
    expect(screen.queryByRole("menuitem", { name: /Administracija/ })).not.toBeInTheDocument()
  })

  it("approves a pending account and protects the admin's own account", async () => {
    const setStatus = vi.fn(() => Promise.resolve("ACTIVE"))
    mutations["adminUsers:setStatus"] = setStatus
    const user = userEvent.setup()

    render(<SignedInApp />)
    await openAdmin(user)
    await user.click(await screen.findByRole("button", { name: "Odobri nalog: Zoran" }))

    expect(setStatus).toHaveBeenCalledWith({ userId: "u2", status: "ACTIVE" })
    expect(screen.getByText("Vaš nalog")).toBeInTheDocument()
  })

  it("shows pending accounts first and switches tabs with the arrow keys", async () => {
    const user = userEvent.setup()

    render(<SignedInApp />)
    await openAdmin(user)

    const members = screen.getByRole("tab", { name: "Članovi, čeka odobrenje: 1" })
    expect(members).toHaveAttribute("aria-selected", "true")
    expect(within(screen.getByRole("region", { name: "Čeka odobrenje (1)" })).getByText("Zoran")).toBeInTheDocument()
    expect(within(screen.getByRole("region", { name: "Članovi" })).queryByText("Zoran")).not.toBeInTheDocument()

    members.focus()
    await user.keyboard("{ArrowRight}")
    expect(screen.getByRole("tab", { name: "Kategorije" })).toHaveFocus()
    expect(screen.getByRole("heading", { name: "Kategorije" })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Obriši Glavno jelo" })).not.toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Izmeni Glavno jelo" }))
    expect(screen.getByRole("button", { name: "Obriši Glavno jelo" })).toBeInTheDocument()
  })

  it("asks before promoting or banning a member", async () => {
    const promote = vi.fn(() => Promise.resolve("ADMIN"))
    const setStatus = vi.fn(() => Promise.resolve("DISABLED"))
    mutations["adminUsers:promote"] = promote
    mutations["adminUsers:setStatus"] = setStatus
    const user = userEvent.setup()

    render(<SignedInApp />)
    await openAdmin(user)
    await user.click(screen.getByRole("button", { name: "Postavi za administratora: Mira" }))
    expect(screen.getByRole("alertdialog", { name: "Postaviti Mira za administratora?" })).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Odustani" }))
    expect(promote).not.toHaveBeenCalled()

    await user.click(screen.getByRole("button", { name: "Postavi za administratora: Mira" }))
    await user.click(screen.getByRole("button", { name: "Da, postavi" }))
    await user.click(screen.getByRole("button", { name: "Onemogući nalog: Mira" }))
    await user.keyboard("{Escape}")
    expect(setStatus).not.toHaveBeenCalled()
    await user.click(screen.getByRole("button", { name: "Onemogući nalog: Mira" }))
    await user.click(screen.getByRole("button", { name: "Da, onemogući" }))

    expect(promote).toHaveBeenCalledWith({ userId: "u3" })
    expect(setStatus).toHaveBeenCalledWith({ userId: "u3", status: "DISABLED" })
  })

  it("at the administrator limit says so once instead of offering promotion", async () => {
    results["adminUsers:list"] = { ...users, activeAdmins: 2 }
    const user = userEvent.setup()

    render(<SignedInApp />)
    await openAdmin(user)

    expect(screen.getByText(/Aktivni administratori: 2\/2\. To je najviše/)).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: /Postavi za administratora/ })).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Onemogući nalog: Mira" })).toBeInTheDocument()
  })

  it("adds categories and shows catalog conflicts in Serbian", async () => {
    const createCategory = vi.fn(() => Promise.resolve("c9"))
    const deleteIngredient = vi.fn(() =>
      Promise.reject(new ConvexError({ code: "CONFLICT", message: "Sastojak se koristi u receptu „Prebranac”." })),
    )
    mutations["catalogAdmin:createCategory"] = createCategory
    mutations["catalogAdmin:deleteIngredient"] = deleteIngredient
    const user = userEvent.setup()

    render(<SignedInApp />)
    await openAdmin(user)
    await user.click(screen.getByRole("tab", { name: "Kategorije" }))
    await user.type(screen.getByLabelText("Nova kategorija"), "Zimnica")
    await user.click(screen.getByRole("button", { name: "Dodaj kategoriju" }))
    expect(createCategory).toHaveBeenCalledWith({ name: "Zimnica" })
    expect(screen.getByLabelText("Nova kategorija")).toHaveValue("")

    await user.click(screen.getByRole("tab", { name: "Sastojci" }))
    await user.click(screen.getByRole("button", { name: "Izmeni Pasulj" }))
    await user.click(screen.getByRole("button", { name: "Obriši Pasulj" }))
    await user.click(screen.getByRole("button", { name: "Da, obriši" }))

    expect(await screen.findByText("Sastojak se koristi u receptu „Prebranac”.")).toBeInTheDocument()
  })

  it("refuses the admin page to regular members", () => {
    results["users:me"] = { displayName: "Mira", status: "ACTIVE", role: "USER" }
    window.history.replaceState(null, "", "/#/admin")

    render(<SignedInApp />)

    expect(screen.getByRole("alert")).toHaveTextContent("samo administratoru")
  })
})

describe("recipe photos", () => {
  const detail = {
    ...summary,
    description: null,
    ownerName: "Mira",
    canEdit: true,
    version: 2,
    externalImageUrl: null,
    hasUploadedImage: true,
    imageUrl: "https://files.example.test/stara.jpg",
    ingredients: [{ ingredientId: "i1", name: "Pasulj", quantity: null, unit: null, note: null, position: 1 }],
    steps: [{ position: 1, instruction: "Skuvati." }],
  }

  beforeEach(() => {
    results["users:me"] = { displayName: "Mira", status: "ACTIVE", role: "USER" }
    results["ingredients:list"] = [{ id: "i1", name: "Pasulj" }]
    results["recipes:get:r1"] = detail
    Object.assign(URL, { createObjectURL: vi.fn(() => "blob:preview"), revokeObjectURL: vi.fn() })
    vi.stubEnv("VITE_CONVEX_URL", "https://happy-otter-123.convex.cloud")
    // A local .env.local sets this one too, and it would win over the address above.
    vi.stubEnv("VITE_CONVEX_SITE_URL", "")
  })

  afterEach(() => vi.unstubAllGlobals())

  const UPLOAD_URL = "https://happy-otter-123.convex.site/images/upload?recipeId=r1"

  const refused = (status: number, code: string, message: string) =>
    new Response(JSON.stringify({ code, message }), { status, headers: { "Content-Type": "application/json" } })

  async function openEditor(user: ReturnType<typeof userEvent.setup>) {
    render(<SignedInApp />)
    await user.click(screen.getByRole("button", { name: "Prebranac iz rerne" }))
    await user.click(screen.getByRole("button", { name: "Izmeni recept" }))
    // Lazy screen: wait until its code has loaded.
    await screen.findByRole("heading", { name: "Izmeni recept" })
  }

  it("uploads a chosen photo after saving the recipe text", async () => {
    const update = vi.fn(() => Promise.resolve("r1"))
    mutations["recipes:update"] = update
    const fetchMock = vi.fn((_url: string, _init?: RequestInit) => Promise.resolve(new Response(null, { status: 204 })))
    vi.stubGlobal("fetch", fetchMock)
    const user = userEvent.setup()

    await openEditor(user)
    expect(screen.getByRole("img", { name: "Trenutna fotografija recepta" })).toHaveAttribute("src", detail.imageUrl)
    await user.upload(
      screen.getByLabelText(/Izaberite fotografiju/),
      new File(["x"], "pasulj.jpg", { type: "image/jpeg" }),
    )
    expect(await screen.findByRole("img", { name: "Pregled izabrane fotografije" })).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Sačuvaj recept" }))

    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({ recipe: expect.objectContaining({ imageUrl: null }) }),
    )
    expect(clerkAuth.getToken).toHaveBeenCalledWith({ template: "convex" })
    expect(fetchMock).toHaveBeenCalledWith(
      UPLOAD_URL,
      expect.objectContaining({
        method: "POST",
        headers: { Authorization: "Bearer token-1", "Content-Type": "image/jpeg" },
      }),
    )
  })

  it("removes the uploaded photo when asked", async () => {
    mutations["recipes:update"] = vi.fn(() => Promise.resolve("r1"))
    const removeRecipeImage = vi.fn(() => Promise.resolve(null))
    mutations["images:removeRecipeImage"] = removeRecipeImage
    const user = userEvent.setup()

    await openEditor(user)
    await user.click(screen.getByRole("button", { name: "Ukloni fotografiju" }))
    await user.click(screen.getByRole("button", { name: "Sačuvaj recept" }))

    expect(removeRecipeImage).toHaveBeenCalledWith({ recipeId: "r1" })
  })

  it("keeps the saved text when the photo upload fails and retries on the version it wrote", async () => {
    const update = vi.fn(() => Promise.resolve("r1"))
    mutations["recipes:update"] = update
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response("", { status: 500 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
    vi.stubGlobal("fetch", fetchMock)
    const user = userEvent.setup()

    await openEditor(user)
    await user.upload(screen.getByLabelText(/Izaberite fotografiju/), new File(["x"], "a.jpg", { type: "image/jpeg" }))
    await user.click(screen.getByRole("button", { name: "Sačuvaj recept" }))

    expect(await screen.findByRole("alert")).toHaveTextContent("Recept je sačuvan, ali fotografija nije.")
    expect(screen.getByRole("button", { name: "Nastavi bez fotografije" })).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Sačuvaj recept" }))

    expect(update).toHaveBeenNthCalledWith(1, expect.objectContaining({ id: "r1", version: 2 }))
    expect(update).toHaveBeenLastCalledWith(expect.objectContaining({ id: "r1", version: 3 }))
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it("shows the upload quota message", async () => {
    mutations["recipes:update"] = vi.fn(() => Promise.resolve("r1"))
    vi.stubGlobal(
      "fetch",
      vi.fn(() =>
        Promise.resolve(
          refused(429, "UPLOAD_LIMIT", "Poslali ste najviše fotografija za jedan sat (20). Pokušajte kasnije."),
        ),
      ),
    )
    const user = userEvent.setup()

    await openEditor(user)
    await user.upload(screen.getByLabelText(/Izaberite fotografiju/), new File(["x"], "a.jpg", { type: "image/jpeg" }))
    await user.click(screen.getByRole("button", { name: "Sačuvaj recept" }))

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Recept je sačuvan, ali fotografija nije. Poslali ste najviše fotografija za jedan sat (20).",
    )
  })

  it("shows why the server refused the uploaded file", async () => {
    mutations["recipes:update"] = vi.fn(() => Promise.resolve("r1"))
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(refused(415, "VALIDATION_FAILED", "Slika mora biti JPEG, PNG ili WebP do 5 MB."))),
    )
    const user = userEvent.setup()

    await openEditor(user)
    await user.upload(screen.getByLabelText(/Izaberite fotografiju/), new File(["x"], "a.jpg", { type: "image/jpeg" }))
    await user.click(screen.getByRole("button", { name: "Sačuvaj recept" }))

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Recept je sačuvan, ali fotografija nije. Slika mora biti JPEG, PNG ili WebP do 5 MB.",
    )
  })

  it("reports a conflict instead of overwriting an edit made elsewhere after a photo failure", async () => {
    const update = vi
      .fn()
      .mockResolvedValueOnce("r1")
      .mockRejectedValueOnce(
        new ConvexError({
          code: "VERSION_CONFLICT",
          message: "Recept je u međuvremenu izmenjen. Učitajte najnoviju verziju.",
        }),
      )
    mutations["recipes:update"] = update
    const fetchMock = vi.fn().mockResolvedValue(new Response("", { status: 500 }))
    vi.stubGlobal("fetch", fetchMock)
    const user = userEvent.setup()

    await openEditor(user)
    await user.upload(screen.getByLabelText(/Izaberite fotografiju/), new File(["x"], "a.jpg", { type: "image/jpeg" }))
    await user.click(screen.getByRole("button", { name: "Sačuvaj recept" }))
    expect(await screen.findByRole("alert")).toHaveTextContent("Recept je sačuvan, ali fotografija nije.")

    // Another tab turned version 3 into 4 meanwhile; the form still sends the version it wrote.
    results["recipes:get:r1"] = { ...detail, version: 4, title: "Tuđa izmena" }
    await user.click(screen.getByRole("button", { name: "Sačuvaj recept" }))

    expect(update).toHaveBeenLastCalledWith(expect.objectContaining({ version: 3 }))
    expect(await screen.findByText(/u međuvremenu izmenjen/)).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})

describe("help", () => {
  beforeEach(() => {
    results["users:me"] = { displayName: "Mira", status: "ACTIVE", role: "USER" }
    results["shopping:list"] = []
  })

  it("opens the guide from the account screen, searches it and shows the place", async () => {
    const user = userEvent.setup()
    window.history.replaceState(null, "", "/#/nalog")
    render(<SignedInApp />)

    await user.click(await screen.findByRole("button", { name: "Pomoć i uputstvo" }))
    expect(await screen.findByRole("heading", { name: "Pomoć", level: 1 })).toBeInTheDocument()
    expect(window.location.hash).toBe("#/pomoc")
    expect(screen.queryByRole("button", { name: /novi članovi/ })).not.toBeInTheDocument()

    await user.type(screen.getByLabelText("Pretraga uputstva"), "tajmer")
    const timer = screen.getByRole("button", { name: "Tajmer" })
    expect(timer).toHaveAttribute("aria-expanded", "true")
    expect(screen.getByText(/tajmer počinje da odbrojava/)).toBeInTheDocument()

    await user.clear(screen.getByLabelText("Pretraga uputstva"))
    await user.click(screen.getByRole("button", { name: "Spisak za kupovinu" }))
    await user.click(screen.getByRole("button", { name: "Pokaži mi" }))
    expect(await screen.findByRole("tab", { name: "Spisak" })).toHaveAttribute("aria-selected", "true")
  })

  it("explains a search without results", async () => {
    window.history.replaceState(null, "", "/#/pomoc")
    render(<SignedInApp />)

    await userEvent.type(await screen.findByLabelText("Pretraga uputstva"), "helikopter")

    expect(screen.getByText("Nema teme za ovu pretragu. Pokušajte drugom rečju.")).toBeInTheDocument()
  })

  it("shows the administrator's topic only to administrators", async () => {
    results["users:me"] = { displayName: "Ana", status: "ACTIVE", role: "ADMIN" }
    results["adminUsers:list"] = { activeAdmins: 1, maxActiveAdmins: 2, pending: 0, users: [] }
    window.history.replaceState(null, "", "/#/pomoc")
    render(<SignedInApp />)

    expect(await screen.findByRole("button", { name: "Za administratora: novi članovi" })).toBeInTheDocument()
  })

  it("shows a tip once and forgets it after Razumem", async () => {
    results["recipes:get:r1"] = {
      ...summary,
      description: null,
      ownerName: "Bakina kuhinja",
      canEdit: false,
      version: 0,
      ingredients: [],
      steps: [{ position: 1, instruction: "Peći 40 minuta." }],
    }
    window.history.replaceState(null, "", "/#/recept/r1")
    const user = userEvent.setup()
    const first = render(<SignedInApp />)

    const tip = screen.getByRole("complementary", { name: "Savet" })
    expect(tip).toHaveTextContent("dodirnite zeleno vreme u koraku")
    await user.click(within(tip).getByRole("button", { name: "Razumem" }))
    expect(screen.queryByRole("complementary", { name: "Savet" })).not.toBeInTheDocument()
    first.unmount()

    // Next visit: the timer tip stays away and the cooking tip takes its turn.
    render(<SignedInApp />)
    expect(screen.getByRole("complementary", { name: "Savet" })).toHaveTextContent("Kuvaj korak po korak")
  })

  it("points new members to the guide from the recipe list", () => {
    render(<SignedInApp />)

    expect(screen.getByRole("complementary", { name: "Savet" })).toHaveTextContent("„Pomoć i uputstvo”")
  })

  it("shows what is new once after an update, not on a first visit", async () => {
    const user = userEvent.setup()
    const firstVisit = render(<SignedInApp />)
    expect(screen.queryByRole("dialog", { name: "Šta je novo" })).not.toBeInTheDocument()
    firstVisit.unmount()

    // A later visit with a release the device has not seen yet.
    localStorage.setItem("whatsNewSeen", "older-release")
    sessionStorage.clear()
    const later = render(<SignedInApp />)
    const news = await screen.findByRole("dialog", { name: "Šta je novo" })
    // Only the newest release, not the older ones.
    expect(news).toHaveTextContent(WHATS_NEW[0].items[0].title)
    expect(news).not.toHaveTextContent("Spisak za kupovinu")
    await user.click(within(news).getByRole("button", { name: "U redu" }))
    expect(screen.queryByRole("dialog", { name: "Šta je novo" })).not.toBeInTheDocument()
    later.unmount()

    sessionStorage.clear()
    render(<SignedInApp />)
    expect(screen.queryByRole("dialog", { name: "Šta je novo" })).not.toBeInTheDocument()
  })

  it("lists every release when the version in the footer is pressed", async () => {
    vi.stubEnv("VITE_APP_RELEASE", "1.1.0")
    const user = userEvent.setup()
    render(<SignedInApp />)

    await user.click(await screen.findByRole("button", { name: /šta je novo/ }))

    const news = screen.getByRole("dialog", { name: "Šta je novo" })
    expect(within(news).getByRole("heading", { name: "Verzija 1.1.0" })).toBeInTheDocument()
    expect(within(news).getByRole("heading", { name: "Verzija 1.0.0" })).toBeInTheDocument()
    expect(news).toHaveTextContent("Spisak za kupovinu")
    await user.click(within(news).getByRole("button", { name: "U redu" }))
    expect(screen.queryByRole("dialog", { name: "Šta je novo" })).not.toBeInTheDocument()
  })

  it("focuses the news heading before the actions and keeps Enter from dismissing the dialog", async () => {
    localStorage.setItem("whatsNewSeen", "older-release")
    localStorage.setItem("lastVisitAt", "1")
    const user = userEvent.setup()
    render(<SignedInApp />)
    const news = await screen.findByRole("dialog", { name: "Šta je novo" })

    expect(within(news).getByRole("heading", { name: "Šta je novo" })).toHaveFocus()
    await user.keyboard("{Enter}")
    expect(news).toBeInTheDocument()
    await user.tab()
    expect(within(news).getByRole("button", { name: "Više u Pomoći" })).toHaveFocus()
    await user.tab()
    expect(within(news).getByRole("button", { name: "U redu" })).toHaveFocus()
  })

  it("opens the matching help topic from what is new", async () => {
    localStorage.setItem("lastVisitAt", "1")
    const user = userEvent.setup()
    render(<SignedInApp />)

    await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Više u Pomoći" }))

    expect(await screen.findByRole("heading", { name: "Pomoć", level: 1 })).toBeInTheDocument()
    const topic = HELP_TOPICS.find((item) => item.id === WHATS_NEW[0].items.find((news) => news.topic)?.topic)
    expect(screen.getByRole("button", { name: topic?.title })).toHaveAttribute("aria-expanded", "true")
  })
})

describe("recipe journal", () => {
  beforeEach(() => {
    results["users:me"] = { displayName: "Mira", status: "ACTIVE", role: "USER" }
    results["recipes:get:r1"] = {
      ...summary,
      description: null,
      ownerName: "Bakina kuhinja",
      canEdit: false,
      version: 0,
      ingredients: [],
      steps: [{ position: 1, instruction: "Skuvati." }],
    }
    window.history.replaceState(null, "", "/#/recept/r1")
  })

  it("shows the member's own history and records a new cooking", async () => {
    results["journal:forRecipe"] = {
      cooked: [
        { id: "c2", at: new Date(2026, 9, 12, 18).getTime(), day: "2026-10-12" },
        { id: "c1", at: new Date(2026, 9, 1, 18).getTime(), day: "2026-10-01" },
      ],
      note: "",
    }
    const mark = vi.fn(() => Promise.resolve("c3"))
    const remove = vi.fn(() => Promise.resolve())
    mutations["journal:markCooked"] = mark
    mutations["journal:removeCooked"] = remove
    const user = userEvent.setup()
    render(<SignedInApp />)

    const journal = screen.getByRole("region", { name: "Moj dnevnik" })
    expect(journal).toHaveTextContent("Ovo vidite samo vi.")
    expect(journal).toHaveTextContent("Skuvano 2 puta")
    expect(journal).not.toHaveTextContent("poslednji put")
    expect(within(journal).getAllByRole("listitem")[0]).toHaveTextContent("pon, 12. okt. 2026.")
    expect(within(journal).queryByText("Danas skuvano")).not.toBeInTheDocument()

    await user.click(within(journal).getByRole("button", { name: "Zabeleži današnje kuvanje" }))
    expect(mark).toHaveBeenCalledWith({ recipeId: "r1", day: isoDay(new Date()) })

    await user.click(within(journal).getByRole("button", { name: "Ukloni zapis od čet, 1. okt. 2026." }))
    expect(remove).toHaveBeenCalledWith({ id: "c1" })
  })

  it("shows a day already recorded as done; × in the list removes it", async () => {
    const now = new Date()
    results["journal:forRecipe"] = {
      cooked: [
        { id: "c2", at: now.getTime(), day: isoDay(now) },
        { id: "c1", at: new Date(2026, 9, 1, 18).getTime(), day: "2026-10-01" },
      ],
      note: "",
    }
    const mark = vi.fn(() => Promise.resolve("c3"))
    const remove = vi.fn(() => Promise.resolve())
    mutations["journal:markCooked"] = mark
    mutations["journal:removeCooked"] = remove
    const user = userEvent.setup()
    render(<SignedInApp />)

    const journal = screen.getByRole("region", { name: "Moj dnevnik" })
    expect(within(journal).getByRole("status")).toHaveTextContent("Danas skuvano")
    expect(within(journal).queryByRole("button", { name: /Zabeleži/ })).not.toBeInTheDocument()

    expect(within(journal).queryByRole("button", { name: "Poništi" })).not.toBeInTheDocument()

    await user.click(within(journal).getAllByRole("button", { name: /^Ukloni zapis od/ })[0])
    expect(remove).toHaveBeenCalledWith({ id: "c2" })
    expect(mark).not.toHaveBeenCalled()
  })

  it("says 100+ when the history goes further back than the dates shown", async () => {
    results["journal:forRecipe"] = {
      cooked: Array.from({ length: 100 }, (_, index) => ({
        id: `c${index}`,
        at: new Date(2026, 0, 1 + index, 18).getTime(),
        day: isoDay(new Date(2026, 0, 1 + index)),
      })).reverse(),
      hasMore: true,
      note: "",
    }
    render(<SignedInApp />)

    const journal = screen.getByRole("region", { name: "Moj dnevnik" })
    expect(journal).toHaveTextContent("Skuvano 100+ puta")
    expect(within(journal).getByRole("button", { name: "Prikaži sve (100+)" })).toBeInTheDocument()
  })

  it("saves a private note only after it changes", async () => {
    results["journal:forRecipe"] = { cooked: [], note: "Manje soli." }
    const save = vi.fn(() => Promise.resolve())
    mutations["journal:saveNote"] = save
    const user = userEvent.setup()
    render(<SignedInApp />)

    const journal = screen.getByRole("region", { name: "Moj dnevnik" })
    expect(journal).toHaveTextContent("Još niste zabeležili da ste ovo skuvali.")
    const field = within(journal).getByLabelText("Moja beleška")
    expect(field).toHaveValue("Manje soli.")
    expect(within(journal).queryByRole("button", { name: "Sačuvaj belešku" })).not.toBeInTheDocument()

    await user.type(field, " Duže peći.")
    await user.click(within(journal).getByRole("button", { name: "Sačuvaj belešku" }))

    expect(save).toHaveBeenCalledWith({ recipeId: "r1", text: "Manje soli. Duže peći." })
    expect(await within(journal).findByText("Beleška je sačuvana.")).toBeInTheDocument()
  })

  it("keeps text typed while a slow note save is still running", async () => {
    results["journal:forRecipe"] = { cooked: [], note: "" }
    let finish = () => {}
    const save = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)))
    mutations["journal:saveNote"] = save
    const user = userEvent.setup()
    render(<SignedInApp />)

    const journal = screen.getByRole("region", { name: "Moj dnevnik" })
    const field = within(journal).getByLabelText("Moja beleška")
    await user.type(field, "Manje soli.")
    await user.click(within(journal).getByRole("button", { name: "Sačuvaj belešku" }))
    expect(within(journal).getByRole("button", { name: "Sačuvaj belešku" })).toBeDisabled()

    await user.type(field, " Duže peći.")
    results["journal:forRecipe"] = { cooked: [], note: "Manje soli." }
    await act(async () => finish())

    expect(field).toHaveValue("Manje soli. Duže peći.")
    expect(save).toHaveBeenCalledTimes(1)
    expect(within(journal).getByRole("button", { name: "Sačuvaj belešku" })).toBeEnabled()
  })

  it("keeps an unsaved note while the connection drops and saves it once it is back", async () => {
    results["journal:forRecipe"] = { cooked: [], note: "" }
    const save = vi.fn(() => Promise.resolve())
    const mark = vi.fn(() => Promise.resolve("c1"))
    mutations["journal:saveNote"] = save
    mutations["journal:markCooked"] = mark
    const online = vi.spyOn(navigator, "onLine", "get").mockReturnValue(true)
    const user = userEvent.setup()
    render(<SignedInApp />)

    await user.type(
      within(screen.getByRole("region", { name: "Moj dnevnik" })).getByLabelText("Moja beleška"),
      "Manje soli.",
    )

    online.mockReturnValue(false)
    act(() => {
      window.dispatchEvent(new Event("offline"))
    })

    const journal = screen.getByRole("region", { name: "Moj dnevnik" })
    expect(within(journal).getByLabelText("Moja beleška")).toHaveValue("Manje soli.")
    expect(journal).toHaveTextContent("ostaje ovde dok je stranica otvorena")
    expect(within(journal).getByRole("button", { name: "Sačuvaj belešku" })).toBeDisabled()
    expect(within(journal).getByRole("button", { name: "Zabeleži današnje kuvanje" })).toBeDisabled()

    online.mockReturnValue(true)
    act(() => {
      window.dispatchEvent(new Event("online"))
    })

    expect(within(journal).getByLabelText("Moja beleška")).toHaveValue("Manje soli.")
    expect(journal).not.toHaveTextContent("ostaje ovde dok je stranica otvorena")
    await user.click(within(journal).getByRole("button", { name: "Sačuvaj belešku" }))
    expect(save).toHaveBeenCalledWith({ recipeId: "r1", text: "Manje soli." })
    expect(mark).not.toHaveBeenCalled()
  })
})

describe("kitchen", () => {
  beforeEach(() => {
    results["users:me"] = { displayName: "Mira", status: "ACTIVE", role: "USER" }
    results["shopping:list"] = [
      { id: "s1", name: "Pasulj", quantity: 500, unit: "g", recipes: ["Prebranac iz rerne"], checked: false },
      { id: "s2", name: "Hleb", quantity: null, unit: null, recipes: [], checked: true },
    ]
    results["mealPlan:week"] = Array.from({ length: 7 }, (_, index) => ({
      day: `2026-10-${String(19 + index).padStart(2, "0")}`,
      entries:
        index === 0
          ? [{ id: "m1", day: "2026-10-19", recipeId: "r1", title: "Prebranac iz rerne", imageUrl: null, servings: 6 }]
          : [],
    }))
  })

  it("opens the shopping list from the navigation and keeps lines to buy first", async () => {
    const user = userEvent.setup()
    render(<SignedInApp />)

    await user.click(screen.getByRole("button", { name: "Kuhinja" }))

    expect(await screen.findByRole("tab", { name: "Spisak" })).toHaveAttribute("aria-selected", "true")
    expect(window.location.hash).toBe("#/spisak")
    const lines = screen.getAllByRole("checkbox")
    expect(lines[0].closest("li")).toHaveTextContent("500 g Pasulj")
    expect(lines[0].closest("li")).toHaveTextContent("za: Prebranac iz rerne")
    expect(lines[1]).toBeChecked()
  })

  it("adds a line by hand, ticks one off and clears what was bought", async () => {
    const add = vi.fn(() => Promise.resolve("s3"))
    const setChecked = vi.fn(() => Promise.resolve())
    const clearChecked = vi.fn(() => Promise.resolve(1))
    mutations["shopping:add"] = add
    mutations["shopping:setChecked"] = setChecked
    mutations["shopping:clearChecked"] = clearChecked
    window.history.replaceState(null, "", "/#/spisak")
    const user = userEvent.setup()
    render(<SignedInApp />)

    await user.type(await screen.findByLabelText("Nova stavka"), "Mleko{Enter}")
    await user.click(screen.getAllByRole("checkbox")[0])
    await user.click(screen.getByRole("button", { name: "Obriši kupljeno (1)" }))

    expect(add).toHaveBeenCalledWith({ name: "Mleko" })
    expect(setChecked).toHaveBeenCalledWith({ id: "s1", checked: true })
    expect(clearChecked).toHaveBeenCalled()
  })

  it("keeps the next line typed while an added line is still saving and sends it once", async () => {
    let finish = (_id: string) => {}
    const add = vi.fn(() => new Promise<string>((resolve) => (finish = resolve)))
    mutations["shopping:add"] = add
    window.history.replaceState(null, "", "/#/spisak")
    const user = userEvent.setup()
    render(<SignedInApp />)

    const field = await screen.findByLabelText("Nova stavka")
    await user.type(field, "Hleb{Enter}")
    await user.click(screen.getByRole("button", { name: "Dodaj na spisak" }))
    await user.type(field, "{Enter}")
    expect(add).toHaveBeenCalledTimes(1)

    await user.clear(field)
    await user.type(field, "Jaja")
    await act(async () => finish("s3"))

    expect(field).toHaveValue("Jaja")
    expect(screen.getByRole("button", { name: "Dodaj na spisak" })).toBeEnabled()
  })

  it("explains an empty shopping list", async () => {
    results["shopping:list"] = []
    window.history.replaceState(null, "", "/#/spisak")
    render(<SignedInApp />)

    expect(await screen.findByRole("heading", { name: "Spisak je prazan" })).toBeInTheDocument()
  })

  it("shows the week's menu, opens a planned recipe and returns to the menu", async () => {
    results["recipes:get:r1"] = {
      ...summary,
      description: null,
      ownerName: "Bakina kuhinja",
      canEdit: false,
      version: 0,
      ingredients: [],
      steps: [],
    }
    const user = userEvent.setup()
    render(<SignedInApp />)
    await user.click(screen.getByRole("button", { name: "Kuhinja" }))
    await user.click(await screen.findByRole("tab", { name: "Jelovnik" }))

    expect(window.location.hash).toBe("#/jelovnik")
    expect(screen.getByRole("heading", { name: /Ponedeljak, 19\. okt\./ })).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Prebranac iz rerne" }))
    await user.click(await screen.findByRole("button", { name: "Nazad" }))

    expect(await screen.findByRole("tab", { name: "Jelovnik" })).toHaveAttribute("aria-selected", "true")
  })

  it("plans a recipe from the menu and puts the week on the shopping list", async () => {
    const plan = vi.fn(() => Promise.resolve("m2"))
    const toShopping = vi.fn(() => Promise.resolve({ added: 7, recipes: 1, skipped: ["So"] }))
    mutations["mealPlan:add"] = plan
    mutations["mealPlan:addWeekToShopping"] = toShopping
    window.history.replaceState(null, "", "/#/jelovnik")
    const user = userEvent.setup()
    render(<SignedInApp />)

    await user.click(await screen.findByRole("button", { name: /Izaberi jelo za Utorak/ }))
    const picker = await screen.findByRole("dialog")
    await user.click(within(picker).getByRole("button", { name: "Prebranac iz rerne" }))
    expect(plan).toHaveBeenCalledWith({ day: "2026-10-20", recipeId: "r1" })
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Sve na spisak za kupovinu" }))
    expect(toShopping).toHaveBeenCalled()
    expect(await screen.findByText(/: 7 sastojaka iz 1 recepta\. Preskočeno jer je u ostavi: So\./)).toBeInTheDocument()
  })

  it("continues the menu's recipe search past a page that found nothing", async () => {
    const plan = vi.fn(() => Promise.resolve("m2"))
    mutations["mealPlan:add"] = plan
    results["recipes:list@0"] = { items: [], hasMore: true, incomplete: false, cursor: { creationTime: 5, ids: [] } }
    results["recipes:list@c5"] = {
      items: [{ ...summary, id: "r9", title: "Stari gulaš" }],
      hasMore: false,
      cursor: null,
    }
    window.history.replaceState(null, "", "/#/jelovnik")
    const user = userEvent.setup()
    render(<SignedInApp />)

    await user.click(await screen.findByRole("button", { name: /Izaberi jelo za Utorak/ }))
    const picker = await screen.findByRole("dialog")
    expect(within(picker).getByText(/Pregledan je deo recepata/)).toBeInTheDocument()
    expect(within(picker).queryByText("Nema recepata za ovu pretragu.")).not.toBeInTheDocument()
    await user.click(within(picker).getByRole("button", { name: "Još recepata" }))

    expect(queryArgs["recipes:list"]).toMatchObject({ cursor: { creationTime: 5 }, limit: 20 })
    const found = await within(picker).findByRole("button", { name: "Stari gulaš" })
    expect(within(picker).queryByRole("button", { name: "Još recepata" })).not.toBeInTheDocument()
    await user.click(found)
    expect(plan).toHaveBeenCalledWith({ day: "2026-10-20", recipeId: "r9" })
  })

  it("puts a recipe on the shopping list for the chosen servings and plans it on a day", async () => {
    results["recipes:get:r1"] = {
      ...summary,
      description: null,
      ownerName: "Bakina kuhinja",
      canEdit: false,
      version: 0,
      ingredients: [{ ingredientId: "i1", name: "Pasulj", quantity: 500, unit: "g", note: null, position: 1 }],
      steps: [],
    }
    const shop = vi.fn(() => Promise.resolve({ added: 1, skipped: [] }))
    const plan = vi.fn(() => Promise.resolve("m2"))
    mutations["shopping:addRecipe"] = shop
    mutations["mealPlan:add"] = plan
    window.history.replaceState(null, "", "/#/recept/r1")
    const user = userEvent.setup()
    render(<SignedInApp />)

    await user.click(screen.getByRole("button", { name: "Više porcija" }))
    await user.click(screen.getByRole("button", { name: "Na spisak za kupovinu" }))
    expect(shop).toHaveBeenCalledWith({ recipeId: "r1", servings: 7 })
    expect(await screen.findByText("Dodato na spisak za kupovinu: 1 sastojak.")).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "U jelovnik" }))
    const days = await screen.findByRole("dialog")
    expect(days).toHaveAccessibleDescription(/Dodaje se za 7 porcija\./)
    await user.click(within(days).getByRole("button", { name: /^Sutra/ }))
    expect(plan).toHaveBeenCalledWith({
      day: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      recipeId: "r1",
      servings: 7,
    })
    expect(await screen.findByText(/Dodato u jelovnik: .*, 7 porcija\./)).toBeInTheDocument()
  })

  it("plans a recipe for its own servings when they were not changed", async () => {
    results["recipes:get:r1"] = {
      ...summary,
      description: null,
      ownerName: "Bakina kuhinja",
      canEdit: false,
      version: 0,
      ingredients: [],
      steps: [],
    }
    const plan = vi.fn(() => Promise.resolve("m2"))
    mutations["mealPlan:add"] = plan
    window.history.replaceState(null, "", "/#/recept/r1")
    const user = userEvent.setup()
    render(<SignedInApp />)

    await user.click(screen.getByRole("button", { name: "U jelovnik" }))
    const days = await screen.findByRole("dialog")
    expect(within(days).getByText(/Dodaje se za 6 porcija\./)).toBeInTheDocument()
    await user.click(within(days).getAllByRole("button", { name: /^Danas/ })[0])
    expect(plan).toHaveBeenCalledWith(expect.objectContaining({ recipeId: "r1", servings: 6 }))
  })

  it("changes a planned recipe's servings with large minus and plus buttons", async () => {
    const setServings = vi.fn(() => Promise.resolve(null))
    mutations["mealPlan:setServings"] = setServings
    window.history.replaceState(null, "", "/#/jelovnik")
    const user = userEvent.setup()
    render(<SignedInApp />)

    const group = await screen.findByRole("group", { name: /Broj porcija: Prebranac iz rerne, Ponedeljak/ })
    expect(within(group).getByText("6 porcija")).toBeInTheDocument()
    await user.click(within(group).getByRole("button", { name: /^Više porcija/ }))
    expect(setServings).toHaveBeenLastCalledWith({ id: "m1", servings: 7 })
    await user.click(within(group).getByRole("button", { name: /^Manje porcija/ }))
    expect(setServings).toHaveBeenLastCalledWith({ id: "m1", servings: 5 })
    // The recipe still opens from its title alone.
    expect(screen.getByRole("button", { name: "Prebranac iz rerne" })).toBeInTheDocument()
  })

  it("counts quick taps from the number on screen", async () => {
    const finishes: Array<() => void> = []
    const setServings = vi.fn(() => new Promise<null>((resolve) => finishes.push(() => resolve(null))))
    mutations["mealPlan:setServings"] = setServings
    window.history.replaceState(null, "", "/#/jelovnik")
    render(<SignedInApp />)

    const group = await screen.findByRole("group", { name: /Broj porcija: Prebranac/ })
    const more = within(group).getByRole("button", { name: /^Više porcija/ })
    fireEvent.click(more)
    fireEvent.click(more)
    expect(setServings).toHaveBeenNthCalledWith(1, { id: "m1", servings: 7 })
    expect(setServings).toHaveBeenNthCalledWith(2, { id: "m1", servings: 8 })
    expect(within(group).getByText("8 porcija")).toBeInTheDocument()
    await act(async () => finishes.forEach((finish) => finish()))
  })

  it("keeps the last tapped servings when an earlier save of the same number finishes first", async () => {
    const finishes: Array<() => void> = []
    const setServings = vi.fn(() => new Promise<null>((resolve) => finishes.push(() => resolve(null))))
    mutations["mealPlan:setServings"] = setServings
    window.history.replaceState(null, "", "/#/jelovnik")
    render(<SignedInApp />)

    const group = await screen.findByRole("group", { name: /Broj porcija: Prebranac/ })
    const more = within(group).getByRole("button", { name: /^Više porcija/ })
    fireEvent.click(more)
    fireEvent.click(within(group).getByRole("button", { name: /^Manje porcija/ }))
    fireEvent.click(more)
    expect(setServings.mock.calls).toEqual([
      [{ id: "m1", servings: 7 }],
      [{ id: "m1", servings: 6 }],
      [{ id: "m1", servings: 7 }],
    ])

    // The first save (7) is done while the last one (also 7) still waits.
    await act(async () => finishes[0]())
    expect(within(group).getByText("7 porcija")).toBeInTheDocument()
    fireEvent.click(more)
    expect(setServings).toHaveBeenLastCalledWith({ id: "m1", servings: 8 })

    // Once the last save is done the menu shows what the server has (still 6 in this fake).
    await act(async () => finishes.forEach((finish) => finish()))
    expect(within(group).getByText("6 porcija")).toBeInTheDocument()
  })

  it("stops the servings at 1 and 99", async () => {
    results["mealPlan:week"] = Array.from({ length: 7 }, (_, index) => ({
      day: `2026-10-${String(19 + index).padStart(2, "0")}`,
      entries:
        index === 0
          ? [
              { id: "m1", day: "2026-10-19", recipeId: "r1", title: "Prebranac iz rerne", imageUrl: null, servings: 1 },
              { id: "m2", day: "2026-10-19", recipeId: "r2", title: "Pita", imageUrl: null, servings: 99 },
            ]
          : [],
    }))
    window.history.replaceState(null, "", "/#/jelovnik")
    render(<SignedInApp />)

    const one = await screen.findByRole("group", { name: /Broj porcija: Prebranac/ })
    expect(within(one).getByRole("button", { name: /^Manje porcija/ })).toBeDisabled()
    const most = screen.getByRole("group", { name: /Broj porcija: Pita/ })
    expect(within(most).getByRole("button", { name: /^Više porcija/ })).toBeDisabled()
  })

  it("sends a recipe to the shopping list once when the button is tapped twice", async () => {
    results["recipes:get:r1"] = {
      ...summary,
      description: null,
      ownerName: "Bakina kuhinja",
      canEdit: false,
      version: 0,
      ingredients: [{ ingredientId: "i1", name: "Pasulj", quantity: 500, unit: "g", note: null, position: 1 }],
      steps: [],
    }
    let finish = (_result: { added: number; skipped: string[] }) => {}
    const shop = vi.fn(() => new Promise((resolve) => (finish = resolve)))
    mutations["shopping:addRecipe"] = shop
    window.history.replaceState(null, "", "/#/recept/r1")
    render(<SignedInApp />)

    const button = screen.getByRole("button", { name: "Na spisak za kupovinu" })
    fireEvent.click(button)
    fireEvent.click(button)
    expect(shop).toHaveBeenCalledTimes(1)
    expect(button).toBeDisabled()

    await act(async () => finish({ added: 1, skipped: [] }))
    expect(button).toBeEnabled()
  })

  it("puts the week on the shopping list once when the button is tapped twice", async () => {
    let finish = (_result: { added: number; recipes: number; skipped: string[] }) => {}
    const toShopping = vi.fn(() => new Promise((resolve) => (finish = resolve)))
    mutations["mealPlan:addWeekToShopping"] = toShopping
    window.history.replaceState(null, "", "/#/jelovnik")
    render(<SignedInApp />)

    const button = await screen.findByRole("button", { name: "Sve na spisak za kupovinu" })
    fireEvent.click(button)
    fireEvent.click(button)
    expect(toShopping).toHaveBeenCalledTimes(1)
    expect(button).toBeDisabled()

    await act(async () => finish({ added: 7, recipes: 1, skipped: [] }))
    expect(button).toBeEnabled()
  })
})

describe("pantry", () => {
  beforeEach(() => {
    results["users:me"] = { displayName: "Mira", status: "ACTIVE", role: "USER" }
    results["ingredients:list"] = [
      { id: "i1", name: "Pasulj" },
      { id: "i2", name: "Šargarepa" },
    ]
    results["pantry:list"] = [{ ingredientId: "i1", name: "Pasulj" }]
    results["pantry:suggestions"] = {
      items: [
        {
          recipeId: "r1",
          title: "Prebranac iz rerne",
          imageUrl: null,
          matchedCount: 1,
          totalCount: 2,
          matchPercent: 50,
          missingIngredients: ["Crni luk"],
        },
      ],
      hasMore: false,
    }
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

  it("adds and removes pantry ingredients found without diacritics", async () => {
    const setItem = vi.fn(() => Promise.resolve(true))
    mutations["pantry:set"] = setItem
    const user = userEvent.setup()

    render(<SignedInApp />)
    await user.click(screen.getByRole("button", { name: "Kuhinja" }))
    await user.click(await screen.findByRole("tab", { name: "Ostava" }))
    // Lazy screen: wait until its code has loaded.
    await screen.findByRole("heading", { name: "Moja ostava" })
    expect(await screen.findByRole("heading", { name: "Moja ostava" })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "+ Pasulj" })).not.toBeInTheDocument()
    await user.type(screen.getByLabelText("Pretraga sastojaka"), "sarg")
    await user.click(screen.getByRole("button", { name: "+ Šargarepa" }))
    await user.click(screen.getByRole("button", { name: "Ukloni iz ostave: Pasulj" }))

    expect(setItem).toHaveBeenCalledWith({ ingredientId: "i2", inPantry: true })
    expect(setItem).toHaveBeenCalledWith({ ingredientId: "i1", inPantry: false })
    expect(window.location.hash).toBe("#/ostava")
  })

  it("shows what is missing and returns to the pantry from a suggested recipe", async () => {
    const user = userEvent.setup()

    render(<SignedInApp />)
    await user.click(screen.getByRole("button", { name: "Kuhinja" }))
    await user.click(await screen.findByRole("tab", { name: "Ostava" }))
    // Lazy screen: wait until its code has loaded.
    await screen.findByRole("heading", { name: "Moja ostava" })
    expect(screen.getByText("Imate 1 od 2 sastojaka (50%)")).toBeInTheDocument()
    expect(screen.getByText("Nedostaje: Crni luk")).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Pogledaj recept: Prebranac iz rerne" }))
    await user.click(screen.getByRole("button", { name: "Nazad" }))

    expect(screen.getByRole("heading", { name: "Moja ostava" })).toBeInTheDocument()
  })

  it("says when suggestions come from only part of the collection", async () => {
    results["pantry:suggestions"] = { ...(results["pantry:suggestions"] as object), incomplete: true }
    const user = userEvent.setup()

    render(<SignedInApp />)
    await user.click(screen.getByRole("button", { name: "Kuhinja" }))
    await user.click(await screen.findByRole("tab", { name: "Ostava" }))
    await screen.findByRole("heading", { name: "Moja ostava" })

    expect(screen.getByText(/predlozi napravljeni od dela kolekcije/)).toBeInTheDocument()
    expect(screen.getByText("Nedostaje: Crni luk")).toBeInTheDocument()
  })

  it("empties the pantry only after confirmation", async () => {
    const clear = vi.fn(() => Promise.resolve(1))
    mutations["pantry:clear"] = clear
    const user = userEvent.setup()

    render(<SignedInApp />)
    await user.click(screen.getByRole("button", { name: "Kuhinja" }))
    await user.click(await screen.findByRole("tab", { name: "Ostava" }))
    // Lazy screen: wait until its code has loaded.
    await screen.findByRole("heading", { name: "Moja ostava" })
    await user.click(screen.getByRole("button", { name: "Isprazni ostavu" }))
    await user.click(screen.getByRole("button", { name: "Odustani" }))
    expect(clear).not.toHaveBeenCalled()
    await user.click(screen.getByRole("button", { name: "Isprazni ostavu" }))
    await user.click(screen.getByRole("button", { name: "Da, isprazni" }))

    expect(clear).toHaveBeenCalledOnce()
  })

  it("guides an empty pantry", async () => {
    results["pantry:list"] = []
    results["pantry:suggestions"] = { items: [], hasMore: false }

    render(<SignedInApp />)
    await userEvent.click(screen.getByRole("button", { name: "Kuhinja" }))
    await userEvent.click(await screen.findByRole("tab", { name: "Ostava" }))
    // Lazy screen: wait until its code has loaded.
    await screen.findByRole("heading", { name: "Moja ostava" })

    expect(screen.getByText("Dodajte sastojke u ostavu da biste dobili predloge.")).toBeInTheDocument()
  })
})

describe("AI draft and dictation", () => {
  const draft = {
    title: "Posni pasulj",
    description: "Pasulj sa lukom.",
    categoryId: "c1",
    difficulty: "EASY",
    prepTimeMinutes: 120,
    servings: 4,
    ingredients: [{ ingredientId: "i1", name: "Pasulj", quantity: 0.5, unit: "kg", note: null }],
    steps: ["Kuvati pasulj dva sata."],
    warnings: ["Sastojak „Lovor” nije pronađen u katalogu."],
    unknownFields: [],
  }

  beforeEach(() => {
    results["users:me"] = { displayName: "Mira", status: "ACTIVE", role: "USER" }
    results["ingredients:list"] = [{ id: "i1", name: "Pasulj" }]
  })

  afterEach(() => {
    Reflect.deleteProperty(window, "SpeechRecognition")
  })

  it("fills the form from the AI draft and lists what to check", async () => {
    const createDraft = vi.fn(() => Promise.resolve(draft))
    mutations["aiDrafts:createDraft"] = createDraft
    const user = userEvent.setup()

    render(<SignedInApp />)
    await user.click(screen.getByRole("button", { name: "Dodaj recept" }))
    // Lazy screen: wait until its code has loaded.
    await screen.findByRole("heading", { name: "Dodaj recept" })
    await user.type(screen.getByLabelText("Tekst recepta"), "Posni pasulj za četiri osobe, pola kile pasulja.")
    await user.click(screen.getByRole("button", { name: "Napravi predlog" }))

    expect(createDraft).toHaveBeenCalledWith({ transcript: "Posni pasulj za četiri osobe, pola kile pasulja." })
    expect(await screen.findByLabelText("Naziv recepta")).toHaveValue("Posni pasulj")
    // The AI never guesses whom the recipe comes from.
    expect(screen.getByLabelText(ORIGIN)).toHaveValue("")
    expect(screen.getByLabelText("Količina za Pasulj")).toHaveValue("0,5")
    expect(screen.getByLabelText("Korak 1")).toHaveValue("Kuvati pasulj dva sata.")
    expect(screen.getByText("Sastojak „Lovor” nije pronađen u katalogu.")).toBeInTheDocument()
  })

  it("asks before replacing what was already entered and shows AI errors in Serbian", async () => {
    mutations["aiDrafts:createDraft"] = vi
      .fn()
      .mockResolvedValueOnce(draft)
      .mockResolvedValueOnce(draft)
      .mockRejectedValueOnce(new ConvexError({ code: "AI_NOT_A_RECIPE", message: "Tekst ne opisuje recept." }))
    const user = userEvent.setup()

    render(<SignedInApp />)
    await user.click(screen.getByRole("button", { name: "Dodaj recept" }))
    // Lazy screen: wait until its code has loaded.
    await screen.findByRole("heading", { name: "Dodaj recept" })
    await user.type(screen.getByLabelText("Naziv recepta"), "Moj pasulj")
    await user.type(screen.getByLabelText(ORIGIN), "Baka Mila")
    await user.type(screen.getByLabelText("Tekst recepta"), "Posni pasulj za četiri osobe.")
    await user.click(screen.getByRole("button", { name: "Napravi predlog" }))
    const replace = await screen.findByRole("alertdialog", { name: "Zameniti uneto AI predlogom?" })
    await user.click(within(replace).getByRole("button", { name: "Odustani" }))
    expect(screen.getByLabelText("Naziv recepta")).toHaveValue("Moj pasulj")

    // Accepting the draft replaces the recipe but keeps whom it comes from.
    await user.click(screen.getByRole("button", { name: "Napravi predlog" }))
    await user.click(
      within(await screen.findByRole("alertdialog", { name: "Zameniti uneto AI predlogom?" })).getByRole("button", {
        name: "Da, zameni",
      }),
    )
    expect(await screen.findByLabelText("Naziv recepta")).toHaveValue("Posni pasulj")
    expect(screen.getByLabelText(ORIGIN)).toHaveValue("Baka Mila")

    await user.click(screen.getByRole("button", { name: "Napravi predlog" }))
    expect(await screen.findByText("Tekst ne opisuje recept.")).toBeInTheDocument()
  })

  it("reads a photographed recipe into the text box for checking before the draft", async () => {
    const text = "Posni pasulj\n500 g pasulja\nKuvati dva sata."
    const readPhoto = vi.fn(() => Promise.resolve({ text }))
    mutations["aiDrafts:readPhoto"] = readPhoto
    const createDraft = vi.fn(() => Promise.resolve(draft))
    mutations["aiDrafts:createDraft"] = createDraft
    const user = userEvent.setup()

    render(<SignedInApp />)
    await user.click(screen.getByRole("button", { name: "Dodaj recept" }))
    await screen.findByRole("heading", { name: "Dodaj recept" })
    fireEvent.change(screen.getByLabelText("Fotografija recepta"), {
      target: { files: [new File(["x"], "sveska.jpg", { type: "image/jpeg" })] },
    })

    expect(await screen.findByLabelText("Tekst recepta")).toHaveValue(text)
    expect(readPhoto).toHaveBeenCalledWith({ image: expect.any(ArrayBuffer) })
    expect(screen.getByRole("status")).toHaveTextContent("Ispravite pogrešno pročitane reči")
    // Nothing fills the form until the member asks for the draft.
    expect(screen.getByLabelText("Naziv recepta")).toHaveValue("")

    await user.click(screen.getByRole("button", { name: "Napravi predlog" }))
    expect(createDraft).toHaveBeenCalledWith({ transcript: text })
    expect(await screen.findByLabelText("Naziv recepta")).toHaveValue("Posni pasulj")
  })

  it("shows why a photo could not be read and leaves the text box as it was", async () => {
    mutations["aiDrafts:readPhoto"] = vi
      .fn()
      .mockRejectedValue(new ConvexError({ code: "AI_NOT_A_RECIPE", message: "Na fotografiji nije pronađen recept." }))
    const user = userEvent.setup()

    render(<SignedInApp />)
    await user.click(screen.getByRole("button", { name: "Dodaj recept" }))
    await screen.findByRole("heading", { name: "Dodaj recept" })
    fireEvent.change(screen.getByLabelText("Fotografija recepta"), {
      target: { files: [new File(["x"], "racun.jpg", { type: "image/jpeg" })] },
    })

    expect(await screen.findByText("Na fotografiji nije pronađen recept.")).toHaveAttribute("role", "alert")
    expect(screen.getByLabelText("Tekst recepta")).toHaveValue("")
    expect(screen.getByRole("button", { name: "Fotografiši recept" })).toBeEnabled()
  })

  it("dictates into the description and starts the recognizer only on demand", async () => {
    const instances: { onresult: ((event: unknown) => void) | null; onstart: (() => void) | null }[] = []
    class FakeRecognition {
      lang = ""
      continuous = false
      interimResults = false
      onstart: (() => void) | null = null
      onend: (() => void) | null = null
      onerror: ((event: { error: string }) => void) | null = null
      onresult: ((event: unknown) => void) | null = null
      constructor() {
        instances.push(this)
      }
      start() {
        this.onstart?.()
      }
      stop() {
        this.onend?.()
      }
      abort() {}
    }
    Object.assign(window, { SpeechRecognition: FakeRecognition })
    const user = userEvent.setup()

    render(<SignedInApp />)
    await user.click(screen.getByRole("button", { name: "Dodaj recept" }))
    // Lazy screen: wait until its code has loaded.
    await screen.findByRole("heading", { name: "Dodaj recept" })
    expect(instances).toHaveLength(0)

    await user.type(screen.getByLabelText("Opis"), "Porodični recept.")
    await user.click(screen.getByRole("button", { name: "Diktiraj opis" }))
    expect(instances).toHaveLength(1)
    act(() =>
      instances[0].onresult?.({
        resultIndex: 0,
        results: [
          { isFinal: true, 0: { transcript: "Kuva se dugo" } },
          { isFinal: true, 0: { transcript: "na tihoj vatri." } },
        ],
      }),
    )

    expect(screen.getByLabelText("Opis")).toHaveValue("Porodični recept. Kuva se dugo na tihoj vatri.")
  })
})

describe("account menu", () => {
  beforeEach(() => {
    results["users:me"] = {
      displayName: "Nikola Vlačić",
      email: "nikola@example.test",
      status: "ACTIVE",
      role: "ADMIN",
    }
    results["adminUsers:list"] = { activeAdmins: 1, maxActiveAdmins: 2, pending: 2, users: [] }
    clerkUser.user = null
  })

  it("shows the greeting and initials in the app's colors instead of Clerk's avatar", () => {
    render(<SignedInApp />)

    expect(screen.getByText("Zdravo, Nikola Vlačić")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Moj nalog: Nikola Vlačić" })).toHaveTextContent("NV")
    expect(screen.queryByText("korisnički meni")).not.toBeInTheDocument()
  })

  it("uses the member's own photo when there is one", () => {
    clerkUser.user = { hasImage: true, imageUrl: "https://img.example.test/me.jpg" }

    const { container } = render(<SignedInApp />)

    expect(container.querySelector(".account-avatar img")).toHaveAttribute("src", "https://img.example.test/me.jpg")
  })

  it("opens account settings, administration and sign-out from the menu", async () => {
    const user = userEvent.setup()

    render(<SignedInApp />)
    await user.click(screen.getByRole("button", { name: "Moj nalog: Nikola Vlačić" }))
    expect(screen.getByRole("menu")).toHaveTextContent("nikola@example.test")

    await user.click(screen.getByRole("menuitem", { name: "Ime, slika i lozinka" }))
    expect(clerk.openUserProfile).toHaveBeenCalled()
    expect(screen.queryByRole("menu")).not.toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Moj nalog: Nikola Vlačić" }))
    await user.click(screen.getByRole("menuitem", { name: /Administracija/ }))
    expect(await screen.findByRole("heading", { name: "Administracija" })).toBeInTheDocument()

    // Wider screens have no "Nalog" in the navigation; the menu leads to the text size setting.
    await user.click(screen.getByRole("button", { name: "Moj nalog: Nikola Vlačić" }))
    // jsdom has no scrolling; the setting is below the fold on a real screen.
    const scroll = vi.fn()
    HTMLElement.prototype.scrollIntoView = scroll
    await user.click(screen.getByRole("menuitem", { name: "Veličina slova" }))
    const sizes = await screen.findByRole("group", { name: "Veličina slova" })
    expect(window.location.hash).toBe("#/nalog")
    expect(scroll).toHaveBeenCalled()
    await waitFor(() => expect(within(sizes).getByRole("button", { name: "Normalna" })).toHaveFocus())
    delete (HTMLElement.prototype as Partial<HTMLElement>).scrollIntoView

    await user.click(screen.getByRole("button", { name: "Moj nalog: Nikola Vlačić" }))
    await user.click(screen.getByRole("menuitem", { name: "Odjavi se" }))
    expect(clerk.signOut).toHaveBeenCalled()
  })

  it("closes with Escape and hides administration from members", async () => {
    results["users:me"] = { displayName: "Mira", email: "mira@example.test", status: "ACTIVE", role: "USER" }
    const user = userEvent.setup()

    render(<SignedInApp />)
    await user.click(screen.getByRole("button", { name: "Moj nalog: Mira" }))
    expect(screen.getByRole("button", { name: "Moj nalog: Mira" })).toHaveTextContent("M")
    expect(screen.queryByRole("menuitem", { name: /Administracija/ })).not.toBeInTheDocument()

    await user.keyboard("{Escape}")
    expect(screen.queryByRole("menu")).not.toBeInTheDocument()
  })
})

describe("account screen and text size", () => {
  beforeEach(() => {
    results["users:me"] = { displayName: "Mira Jović", email: "mira@example.test", status: "ACTIVE", role: "USER" }
  })

  afterEach(() => {
    localStorage.clear()
    delete document.documentElement.dataset.textSize
  })

  it("opens from the bottom navigation and remembers a larger text size", async () => {
    const user = userEvent.setup()

    render(<SignedInApp />)
    await user.click(screen.getByRole("button", { name: "Nalog" }))
    expect(await screen.findByRole("heading", { name: "Mira Jović" })).toBeInTheDocument()
    expect(window.location.hash).toBe("#/nalog")

    await user.click(screen.getByRole("button", { name: "Najveća" }))

    expect(screen.getByRole("button", { name: "Najveća" })).toHaveAttribute("aria-pressed", "true")
    expect(document.documentElement.dataset.textSize).toBe("largest")
    expect(localStorage.getItem("bakini-recepti:text-size")).toBe("largest")
  })

  it("greets by time of day", () => {
    expect([greeting(8), greeting(13), greeting(21)]).toEqual(["Dobro jutro", "Dobar dan", "Dobro veče"])
  })
})

describe("simple mode", () => {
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
    results["users:me"] = { displayName: "Mira", email: "mira@example.test", status: "ACTIVE", role: "USER" }
    results["ingredients:list"] = [
      { id: "i1", name: "Pasulj" },
      { id: "i2", name: "Šargarepa" },
    ]
  })

  afterEach(() => {
    delete document.documentElement.dataset.textSize
  })

  function turnOn() {
    localStorage.setItem("bakini-recepti:simple-mode", "on")
  }

  it("turns on and off only with the account switch and raises the text size", async () => {
    const user = userEvent.setup()

    render(<SignedInApp />)
    await user.click(screen.getByRole("button", { name: "Nalog" }))
    await user.click(await screen.findByRole("switch", { name: "Jednostavan prikaz" }))

    expect(await screen.findByRole("switch", { name: "Jednostavan prikaz" })).toHaveAttribute("aria-checked", "true")
    expect(localStorage.getItem("bakini-recepti:simple-mode")).toBe("on")
    expect(document.documentElement.dataset.textSize).toBe("large")
    // The full app's bottom bar is gone.
    expect(screen.queryByRole("navigation", { name: "Glavna navigacija" })).not.toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Početna" }))
    expect(await screen.findByRole("button", { name: "Moji omiljeni" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Dodaj recept" })).toBeInTheDocument()
    // The start screen has no second way out of simple mode, only the account.
    expect(screen.queryByRole("button", { name: /Običan prikaz/ })).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Nalog i pomoć" })).toHaveAccessibleDescription(
      "Ime, veličina slova, prikaz i uputstvo",
    )

    await user.click(screen.getByRole("button", { name: "Nalog i pomoć" }))
    await user.click(await screen.findByRole("switch", { name: "Jednostavan prikaz" }))
    expect(screen.getByRole("navigation", { name: "Glavna navigacija" })).toBeInTheDocument()
    expect(screen.getByRole("switch", { name: "Jednostavan prikaz" })).toHaveAttribute("aria-checked", "false")
    expect(localStorage.getItem("bakini-recepti:simple-mode")).toBeNull()
  })

  it("opens a category's recipes and shows only reading and cooking on the recipe", async () => {
    turnOn()
    results["recipes:get:r1"] = detail
    const user = userEvent.setup()

    render(<SignedInApp />)
    await user.click(await screen.findByRole("button", { name: "Svi recepti" }))
    await user.click(await screen.findByRole("button", { name: "Glavno jelo" }))
    expect(window.location.hash).toBe("#/kategorija/glavno-jelo")
    expect(await screen.findByRole("heading", { name: "Glavno jelo" })).toBeInTheDocument()
    expect(queryArgs["recipes:list"]).toMatchObject({ categorySlug: "glavno-jelo" })

    await user.click(screen.getByRole("button", { name: /Prebranac iz rerne/ }))
    expect(await screen.findByRole("button", { name: "Počni kuvanje" })).toBeInTheDocument()
    for (const hidden of ["U jelovnik", "Podeli", "Izmeni recept", "Obriši recept", "Na spisak za kupovinu"])
      expect(screen.queryByRole("button", { name: hidden })).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Dodaj u omiljene" })).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Nazad" }))
    expect(window.location.hash).toBe("#/kategorija/glavno-jelo")
    await user.click(screen.getByRole("button", { name: "Nazad" }))
    expect(window.location.hash).toBe("#/kategorije")
  })

  it("searches only after something is typed", async () => {
    turnOn()
    const user = userEvent.setup()

    render(<SignedInApp />)
    await user.click(await screen.findByRole("button", { name: "Nađi recept" }))
    expect(await screen.findByText(/Upišite ili izgovorite/)).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: /Prebranac iz rerne/ })).not.toBeInTheDocument()

    await user.type(screen.getByLabelText("Naziv jela ili sastojak"), "pasulj")
    expect(await screen.findByRole("button", { name: /Prebranac iz rerne/ })).toBeInTheDocument()
    expect(queryArgs["recipes:list"]).toMatchObject({ q: "pasulj" })
  })

  it("shows whom a found recipe comes from", async () => {
    turnOn()
    results["recipes:list"] = { items: [{ ...summary, origin: "Baka Mila" }], hasMore: false }
    const user = userEvent.setup()

    render(<SignedInApp />)
    await user.click(await screen.findByRole("button", { name: "Nađi recept" }))
    await user.type(await screen.findByLabelText("Naziv jela ili sastojak"), "baka")

    expect(await screen.findByRole("button", { name: /Prebranac iz rerne.*Od: Baka Mila/ })).toBeInTheDocument()
    expect(queryArgs["recipes:list"]).toMatchObject({ q: "baka" })
  })

  it("adds a recipe one question at a time and reads typed amounts", async () => {
    turnOn()
    const create = vi.fn(() => Promise.resolve("r9"))
    mutations["recipes:create"] = create
    results["recipes:get:r9"] = { ...detail, id: "r9", title: "Čorba" }
    const user = userEvent.setup()

    render(<SignedInApp />)
    await user.click(await screen.findByRole("button", { name: "Dodaj recept" }))
    await user.click(await screen.findByRole("button", { name: "Upišite korak po korak" }))

    await user.click(screen.getByRole("button", { name: "Dalje" }))
    expect(screen.getByRole("alert")).toHaveTextContent("Upišite kako se jelo zove.")
    await user.type(screen.getByLabelText("Naziv recepta"), "Čorba")
    await user.type(screen.getByLabelText(ORIGIN), "Baka Mila")
    await user.click(screen.getByRole("button", { name: "Dalje" }))

    await user.click(screen.getByRole("button", { name: "Dalje" }))
    expect(screen.getByRole("alert")).toHaveTextContent("Izaberite vrstu jela.")
    await user.click(screen.getByRole("button", { name: "Glavno jelo" }))
    await user.click(screen.getByRole("button", { name: "Dalje" }))

    expect(screen.getByRole("heading", { name: "Šta vam treba?" })).toBeInTheDocument()
    await user.type(screen.getByLabelText("Dodajte sastojak"), "sargar")
    await user.click(screen.getByRole("button", { name: "Šargarepa" }))
    await user.type(screen.getByLabelText("Koliko? Šargarepa"), "1/2 kg")
    await user.type(screen.getByLabelText("Dodajte sastojak"), "pasu")
    await user.click(screen.getByRole("button", { name: "Pasulj" }))
    await user.type(screen.getByLabelText("Koliko? Pasulj"), "0 g")
    await user.click(screen.getByRole("button", { name: "Dalje" }))
    expect(screen.getByRole("alert")).toHaveTextContent("Pasulj: Količina mora biti veća od nule.")
    await user.clear(screen.getByLabelText("Koliko? Pasulj"))
    await user.type(screen.getByLabelText("Koliko? Pasulj"), "po ukusu")
    await user.click(screen.getByRole("button", { name: "Dalje" }))

    await user.type(screen.getByLabelText("Korak 1"), "Iseckati.")
    await user.click(screen.getByRole("button", { name: "Dodaj još jedan korak" }))
    await user.click(screen.getByRole("button", { name: "Dalje" }))

    await user.click(screen.getByRole("button", { name: "Jedna osoba više" }))
    await user.click(screen.getByRole("button", { name: "1 sat" }))
    await user.click(screen.getByRole("button", { name: "Sačuvaj recept" }))

    expect(create).toHaveBeenCalledWith({
      recipe: {
        title: "Čorba",
        origin: "Baka Mila",
        description: null,
        categoryId: "c1",
        prepTimeMinutes: 60,
        servings: 5,
        difficulty: "EASY",
        imageUrl: null,
        ingredients: [
          { ingredientId: "i2", quantity: 0.5, unit: "kg", note: null },
          { ingredientId: "i1", quantity: null, unit: null, note: "po ukusu" },
        ],
        // The empty second step is left out.
        steps: ["Iseckati."],
      },
    })
    expect(await screen.findByRole("heading", { name: "Čorba" })).toBeInTheDocument()
    expect(window.location.hash).toBe("#/recept/r9")
  })

  it("fills the questions from a photographed recipe for checking", async () => {
    turnOn()
    const readPhoto = vi.fn(() => Promise.resolve({ text: "Posni pasulj\npola kile pasulja" }))
    mutations["aiDrafts:readPhoto"] = readPhoto
    mutations["aiDrafts:createDraft"] = vi.fn(() =>
      Promise.resolve({
        title: "Posni pasulj",
        description: "Pasulj sa lukom.",
        categoryId: "c1",
        difficulty: "EASY",
        prepTimeMinutes: 150,
        servings: 4,
        ingredients: [{ ingredientId: "i1", name: "Pasulj", quantity: 0.5, unit: "kg", note: "preko noći potopljen" }],
        steps: ["Kuvati pasulj dva sata."],
        warnings: ["Sastojak „Lovor” nije pronađen u katalogu."],
        unknownFields: [],
      }),
    )
    const user = userEvent.setup()

    render(<SignedInApp />)
    await user.click(await screen.findByRole("button", { name: "Dodaj recept" }))
    // Without speech recognition there is nothing to tell the recipe to.
    expect(await screen.findByRole("button", { name: /Fotografišite recept/ })).toHaveClass("primary")
    expect(screen.queryByRole("button", { name: /Ispričajte recept/ })).not.toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: /Fotografišite recept/ }))
    // Only the photo here: no dictation and no text box until something is read.
    expect(screen.queryByRole("button", { name: /pričate|Diktiraj/ })).not.toBeInTheDocument()
    expect(screen.queryByLabelText("Pročitano sa fotografije")).not.toBeInTheDocument()
    fireEvent.change(screen.getByLabelText("Fotografija recepta"), {
      target: { files: [new File(["x"], "sveska.jpg", { type: "image/jpeg" })] },
    })
    const read = await screen.findByLabelText("Pročitano sa fotografije")
    expect(read).toHaveValue("Posni pasulj\npola kile pasulja")
    expect(readPhoto).toHaveBeenCalledWith({ image: expect.any(ArrayBuffer) })
    await user.type(read, " za četiri osobe")
    await user.click(screen.getByRole("button", { name: "Zapiši recept" }))
    expect(mutations["aiDrafts:createDraft"]).toHaveBeenCalledWith({
      transcript: "Posni pasulj\npola kile pasulja za četiri osobe",
    })

    expect(await screen.findByLabelText("Naziv recepta")).toHaveValue("Posni pasulj")
    // The AI never guesses whom the recipe comes from.
    expect(screen.getByLabelText(ORIGIN)).toHaveValue("")
    expect(screen.getByText("Sastojak „Lovor” nije pronađen u katalogu.")).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Dalje" }))
    expect(screen.getByRole("button", { name: /Glavno jelo/ })).toHaveAttribute("aria-pressed", "true")
    await user.click(screen.getByRole("button", { name: "Dalje" }))
    expect(screen.getByLabelText("Koliko? Pasulj")).toHaveValue("0,5 kg")
    expect(screen.getByText("preko noći potopljen")).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Dalje" }))
    await user.click(screen.getByRole("button", { name: "Dalje" }))
    // A time outside the usual choices is kept as its own choice.
    expect(screen.getByRole("button", { name: "2 h 30 min" })).toHaveAttribute("aria-pressed", "true")
  })

  it("writes down a told recipe without offering a photo", async () => {
    turnOn()
    const instances: { onresult: ((event: unknown) => void) | null }[] = []
    class FakeRecognition {
      lang = ""
      continuous = false
      interimResults = false
      onstart: (() => void) | null = null
      onend: (() => void) | null = null
      onerror: ((event: { error: string }) => void) | null = null
      onresult: ((event: unknown) => void) | null = null
      constructor() {
        instances.push(this)
      }
      start() {
        this.onstart?.()
      }
      stop() {
        this.onend?.()
      }
      abort() {}
    }
    Object.assign(window, { SpeechRecognition: FakeRecognition })
    const createDraft = vi.fn(() => new Promise(() => {}))
    mutations["aiDrafts:createDraft"] = createDraft
    const user = userEvent.setup()

    try {
      render(<SignedInApp />)
      await user.click(await screen.findByRole("button", { name: "Dodaj recept" }))
      await user.click(await screen.findByRole("button", { name: /Ispričajte recept/ }))
      expect(screen.queryByRole("button", { name: /Fotografiši/ })).not.toBeInTheDocument()
      // Nothing to write down yet.
      expect(screen.queryByRole("button", { name: "Zapiši recept" })).not.toBeInTheDocument()

      await user.click(screen.getByRole("button", { name: "Počnite da pričate" }))
      expect(screen.getByRole("status")).toHaveTextContent("Slušamo")
      act(() =>
        instances[0].onresult?.({ resultIndex: 0, results: [{ isFinal: true, 0: { transcript: "Posni pasulj." } }] }),
      )
      expect(screen.getByLabelText("Zapisano")).toHaveValue("Posni pasulj.")
      await user.click(screen.getByRole("button", { name: "Završite pričanje" }))
      await user.click(screen.getByRole("button", { name: "Zapiši recept" }))

      expect(createDraft).toHaveBeenCalledWith({ transcript: "Posni pasulj." })
      expect(screen.getByRole("button", { name: "Zapisujemo recept…" })).toBeDisabled()
    } finally {
      Reflect.deleteProperty(window, "SpeechRecognition")
    }
  })

  it("asks before leaving a started recipe", async () => {
    turnOn()
    const user = userEvent.setup()

    render(<SignedInApp />)
    await user.click(await screen.findByRole("button", { name: "Dodaj recept" }))
    await user.click(await screen.findByRole("button", { name: "Upišite korak po korak" }))
    await user.type(screen.getByLabelText("Naziv recepta"), "Čorba")
    await user.click(screen.getByRole("button", { name: "Odustani" }))

    expect(await screen.findByRole("alertdialog", { name: "Napustiti formu bez čuvanja?" })).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Nastavi unos" }))
    expect(screen.getByLabelText("Naziv recepta")).toHaveValue("Čorba")
  })

  it("points to the full app for screens it does not have", async () => {
    turnOn()
    window.history.replaceState(null, "", "/#/spisak")

    render(<SignedInApp />)

    expect(await screen.findByRole("heading", { name: "Ovo je u običnom prikazu" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Pređi na običan prikaz" })).toBeInTheDocument()
  })
})

describe("returning from a recipe", () => {
  const detail = {
    ...summary,
    description: "",
    ownerName: "Mira",
    canEdit: false,
    version: 0,
    ingredients: [],
    steps: [],
  }

  beforeEach(() => {
    results["users:me"] = { id: "u1", displayName: "Mira", email: "mira@example.test", status: "ACTIVE", role: "USER" }
    results["recipes:get:r1"] = detail
  })

  it("keeps the search, category and loaded pages of the list, but not on a new visit", async () => {
    results["recipes:list@0"] = { items: [summary], hasMore: true }
    results["recipes:list@24"] = { items: [{ ...summary, id: "r2", title: "Sarma" }], hasMore: false }
    const user = userEvent.setup()
    render(<SignedInApp />)

    await user.type(screen.getByRole("searchbox"), "pasulj")
    await user.click(screen.getByRole("button", { name: "Glavno jelo" }))
    await user.click(screen.getByRole("button", { name: "Učitaj još" }))
    await user.click(screen.getByRole("button", { name: "Prebranac iz rerne" }))
    await user.click(await screen.findByRole("button", { name: "Nazad" }))

    expect(await screen.findByRole("searchbox")).toHaveValue("pasulj")
    expect(screen.getByRole("button", { name: "Glavno jelo" })).toHaveAttribute("aria-pressed", "true")
    expect(screen.getByRole("button", { name: "Sarma" })).toBeInTheDocument()

    // The browser's back button returns the same way.
    await user.click(screen.getByRole("button", { name: "Prebranac iz rerne" }))
    await act(async () => {
      window.history.back()
      await new Promise((resolve) => window.addEventListener("popstate", resolve, { once: true }))
    })
    expect(await screen.findByRole("searchbox")).toHaveValue("pasulj")

    // Choosing "Recepti" in the navigation starts the list afresh.
    await user.click(screen.getByRole("button", { name: "Kuhinja" }))
    await screen.findByRole("tab", { name: "Spisak" })
    await user.click(screen.getByRole("button", { name: "Recepti" }))
    expect(await screen.findByRole("searchbox")).toHaveValue("")
    expect(screen.getByRole("button", { name: "Sve" })).toHaveAttribute("aria-pressed", "true")
  })

  it("keeps each visit's search apart when going back past a newer visit", async () => {
    const user = userEvent.setup()
    render(<SignedInApp />)
    const back = () =>
      act(async () => {
        window.history.back()
        await new Promise((resolve) => window.addEventListener("popstate", resolve, { once: true }))
      })

    await user.type(screen.getByRole("searchbox"), "pasulj")
    await user.click(screen.getByRole("button", { name: "Prebranac iz rerne" }))
    await user.click(await screen.findByRole("button", { name: "Recepti" }))
    expect(await screen.findByRole("searchbox")).toHaveValue("")
    await user.type(screen.getByRole("searchbox"), "sarma")

    await back()
    expect(await screen.findByRole("heading", { name: "Prebranac iz rerne" })).toBeInTheDocument()
    await back()
    expect(await screen.findByRole("searchbox")).toHaveValue("pasulj")

    // Forward again finds the newer search.
    await act(async () => {
      window.history.forward()
      await new Promise((resolve) => window.addEventListener("popstate", resolve, { once: true }))
    })
    await act(async () => {
      window.history.forward()
      await new Promise((resolve) => window.addEventListener("popstate", resolve, { once: true }))
    })
    expect(await screen.findByRole("searchbox")).toHaveValue("sarma")
  })

  it.each(["Recepti", "Omiljeni"])(
    "returns to the original search after visiting %s and using browser Back",
    async (tab) => {
      const user = userEvent.setup()
      render(<SignedInApp />)
      await user.type(screen.getByRole("searchbox"), "pasulj")
      await user.click(screen.getByRole("button", { name: summary.title }))
      await user.click(screen.getByRole("button", { name: tab }))
      await user.type(screen.getByRole("searchbox"), tab === "Omiljeni" ? "prebranac" : "sarma")

      const back = () =>
        act(async () => {
          const moved = new Promise((resolve) => window.addEventListener("popstate", resolve, { once: true }))
          window.history.back()
          await moved
        })
      // Open the same recipe from another section before revisiting the original detail.
      if (tab === "Omiljeni") {
        await user.click(screen.getByRole("button", { name: summary.title }))
        await back()
      }
      await back()
      expect(screen.getByRole("button", { name: "Recepti" })).toHaveAttribute("aria-current", "true")
      await user.click(screen.getByRole("button", { name: "Nazad" }))
      expect(screen.getByRole("searchbox")).toHaveValue("pasulj")
    },
  )

  it("keeps the week of the menu", async () => {
    results["mealPlan:week"] = Array.from({ length: 7 }, (_, index) => ({
      day: `2026-10-${String(19 + index).padStart(2, "0")}`,
      entries:
        index === 0
          ? [{ id: "m1", day: "2026-10-19", recipeId: "r1", title: "Prebranac iz rerne", imageUrl: null, servings: 6 }]
          : [],
    }))
    window.history.replaceState(null, "", "/#/jelovnik")
    const user = userEvent.setup()
    render(<SignedInApp />)

    await user.click(await screen.findByRole("button", { name: "Sledeća nedelja" }))
    const shown = queryArgs["mealPlan:week"]
    expect(screen.queryByText("Ova nedelja")).not.toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Prebranac iz rerne" }))
    await user.click(await screen.findByRole("button", { name: "Nazad" }))

    expect(await screen.findByRole("button", { name: "Sledeća nedelja" })).toBeInTheDocument()
    expect(queryArgs["mealPlan:week"]).toEqual(shown)
    expect(screen.queryByText("Ova nedelja")).not.toBeInTheDocument()
  })

  it("keeps the search in simple mode", async () => {
    localStorage.setItem("bakini-recepti:simple-mode", "on")
    window.history.replaceState(null, "", "/#/pretraga")
    const user = userEvent.setup()
    render(<SignedInApp />)

    await user.type(await screen.findByLabelText("Naziv jela ili sastojak"), "pasulj")
    await user.click(await screen.findByRole("button", { name: /Prebranac iz rerne/ }))
    await user.click(await screen.findByRole("button", { name: "Nazad" }))

    expect(await screen.findByLabelText("Naziv jela ili sastojak")).toHaveValue("pasulj")
  })

  it("forgets the remembered lists on sign-out", async () => {
    const user = userEvent.setup()
    const { unmount } = render(<SignedInApp />)
    await user.type(screen.getByRole("searchbox"), "pasulj")
    await user.click(screen.getByRole("button", { name: "Prebranac iz rerne" }))
    await screen.findByRole("heading", { name: "Prebranac iz rerne" })
    unmount()
    await signOut(clerk)
    expect(clerk.signOut).toHaveBeenCalled()

    // Whoever signs in next and goes back finds the list as new.
    render(<SignedInApp />)
    await user.click(await screen.findByRole("button", { name: "Nazad" }))
    expect(await screen.findByRole("searchbox")).toHaveValue("")
  })

  it("forgets the remembered lists when another account signs in", async () => {
    const user = userEvent.setup()
    const { unmount } = render(<SignedInApp />)
    await user.type(screen.getByRole("searchbox"), "pasulj")
    await user.click(screen.getByRole("button", { name: "Prebranac iz rerne" }))
    unmount()

    results["users:me"] = { id: "u2", displayName: "Pera", email: "pera@example.test", status: "ACTIVE", role: "USER" }
    render(<SignedInApp />)
    await user.click(await screen.findByRole("button", { name: "Nazad" }))
    expect(await screen.findByRole("searchbox")).toHaveValue("")
  })
})

describe("request access", () => {
  it("shows Clerk's waitlist inside the app and leads back to sign-in", () => {
    render(<RequestAccessScreen />)

    const form = screen.getByRole("form", { name: "Lista čekanja" })
    expect(form).toHaveAttribute("data-sign-in", "/")
    expect(form).toHaveAttribute("data-after-join", "/")
  })
})

describe("quantity format", () => {
  it("uses the Serbian decimal comma", () => {
    expect([formatQuantity(0.5), formatQuantity(500), formatQuantity(1.25)]).toEqual(["0,5", "500", "1,25"])
  })
})

describe("Serbian Latin localization", () => {
  it("transliterates Cyrillic, including two-letter sounds", () => {
    expect(toLatin("Копирај љубав, њива, џем")).toBe("Kopiraj ljubav, njiva, džem")
    expect(JSON.stringify(srLatin)).not.toMatch(/[Ѐ-ӿ]/)
  })

  it("fills the sign-in strings Clerk leaves in English and keeps its own translations", () => {
    expect(srLatin.formFieldInputPlaceholder__emailAddress).toBe("Unesite e-mail adresu")
    expect(srLatin.signIn?.protectCheck?.title).toBe("Provera zahteva")
    expect(srLatin.reverification?.password?.subtitle).toBe("Unesite trenutnu lozinku da biste nastavili.")
    expect(srLatin.reverification?.alternativeMethods?.blockButton__emailCode).toContain("{{identifier}}")
    // Present in Clerk's sr-RS, so untouched (only transliterated).
    expect(srLatin.signIn?.start?.actionLink).toBe(toLatin(String(srRS.signIn?.start?.actionLink)))
  })

  it("addresses members with Vi on the sign-in screen and translates the waitlist", () => {
    expect(srLatin.signIn?.start?.title).toBe("Prijavite se")
    expect(srLatin.signIn?.start?.subtitle).toBe("Dobro došli u porodični kuvar.")
    expect(srLatin.signIn?.start?.actionText__join_waitlist).toBe("Nemate nalog?")
    expect(srLatin.signIn?.start?.actionLink__join_waitlist).toBe("Zatražite pristup")
    expect(srLatin.waitlist?.start?.formButton).toBe("Zatražite pristup")
    expect(srLatin.waitlist?.success?.title).toBe("Zahtev je poslat")
    // Replacing a few strings keeps the rest of the section.
    expect(srLatin.signIn?.start?.actionLink__use_phone).toBe("Koristi telefon")
  })
})

describe("family cookbook", () => {
  const book = (id: string, title: string, category: string, displayOrder: number, extra = {}) => ({
    id,
    title,
    category: { name: category, displayOrder },
    ownerName: "Baka",
    description: null,
    prepTimeMinutes: 60,
    servings: 4,
    difficulty: "EASY",
    imageUrl: null,
    ingredients: [{ position: 1, name: "Pasulj", quantity: 0.5, unit: "kg", note: "beli" }],
    steps: ["Skuvati pasulj.", "Zapeći u rerni."],
    ...extra,
  })

  const pita = {
    ...summary,
    id: "r2",
    title: "Pita sa jabukama",
    category: { id: "c2", name: "Deserti", slug: "deserti" },
  }

  beforeEach(() => {
    results["users:me"] = { displayName: "Ime Prezime", email: "n@example.test", status: "ACTIVE", role: "USER" }
    results["recipes:list"] = { items: [summary, pita], hasMore: false }
    results["recipes:cookbook"] = [
      book("r2", "Pita sa jabukama", "Deserti", 5),
      book("r1", "Prebranac iz rerne", "Glavno jelo", 2, { description: "Zapečeni pasulj.", origin: "Baka Mila" }),
      book("r3", "Đuveč", "Glavno jelo", 2, { ownerName: null }),
    ]
  })

  it("opens from the recipe list and the account menu", async () => {
    const user = userEvent.setup()
    render(<SignedInApp />)

    await user.click(screen.getByRole("button", { name: "Napravi kuvar" }))
    expect(window.location.hash).toBe("#/kuvar")
    expect(await screen.findByRole("heading", { name: "Porodični kuvar" })).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Recepti" }))
    await user.click(screen.getByRole("button", { name: "Moj nalog: Ime Prezime" }))
    await user.click(screen.getByRole("menuitem", { name: "Porodični kuvar" }))
    expect(window.location.hash).toBe("#/kuvar")
  })

  it("picks recipes from favorites, own recipes or all, within the limit", async () => {
    const user = userEvent.setup()
    window.history.replaceState(null, "", "/#/kuvar")
    render(<SignedInApp />)

    // Favorites come first, sorted by title.
    await screen.findByRole("checkbox", { name: /Prebranac iz rerne/ })
    expect(queryArgs["recipes:list"]).toMatchObject({ favoritesOnly: true, sort: "title" })
    expect(screen.getByRole("button", { name: /Napravi knjižicu/ })).toBeDisabled()

    await user.click(screen.getByRole("button", { name: "Moji recepti" }))
    expect(queryArgs["recipes:list"]).toMatchObject({ mineOnly: true })
    expect(queryArgs["recipes:list"]).not.toHaveProperty("favoritesOnly", true)
    await user.click(screen.getByRole("button", { name: "Svi recepti" }))
    await user.click(screen.getByRole("button", { name: "Glavno jelo" }))
    expect(queryArgs["recipes:list"]).toMatchObject({ categorySlug: "glavno-jelo" })

    await user.click(screen.getByRole("checkbox", { name: /Pita sa jabukama/ }))
    expect(screen.getByText(/Izabrano: 1 recept/)).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Označi sve prikazane" }))
    expect(screen.getByText(/Izabrano: 2 recepta/)).toBeInTheDocument()
    expect(screen.getByRole("checkbox", { name: /Prebranac iz rerne/ })).toBeChecked()

    await user.click(screen.getByRole("button", { name: "Poništi izbor" }))
    expect(screen.getByText("Još niste izabrali recept.", { exact: false })).toBeInTheDocument()
  })

  it("stops adding recipes at sixty", async () => {
    const user = userEvent.setup()
    sessionStorage.setItem(
      "bakini-recepti:cookbook",
      JSON.stringify({ ids: Array.from({ length: 60 }, (_, index) => `x${index}`), dedication: "", photos: true }),
    )
    window.history.replaceState(null, "", "/#/kuvar")
    render(<SignedInApp />)

    const box = await screen.findByRole("checkbox", { name: /Prebranac iz rerne/ })
    expect(box).toBeDisabled()
    expect(screen.getByText(/Izabrano: 60 recepata \(najviše\)/)).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Označi sve prikazane" })).toBeDisabled()
    await user.click(screen.getByRole("button", { name: /Napravi knjižicu/ }))
    expect(queryArgs["recipes:cookbook"]).toEqual({ ids: expect.arrayContaining(["x0", "x59"]) })
  })

  it("builds the booklet: cover, contents by category and one page per recipe in order", async () => {
    const user = userEvent.setup()
    const print = vi.fn()
    vi.stubGlobal("print", print)
    window.history.replaceState(null, "", "/#/kuvar")
    render(<SignedInApp />)

    await user.click(await screen.findByRole("checkbox", { name: /Prebranac iz rerne/ }))
    await user.click(screen.getByRole("checkbox", { name: /Pita sa jabukama/ }))
    await user.click(screen.getByRole("button", { name: /Napravi knjižicu/ }))
    expect(queryArgs["recipes:cookbook"]).toEqual({ ids: ["r1", "r2"] })

    const cover = screen.getByRole("region", { name: "Naslovna strana" })
    expect(within(cover).getByRole("heading", { name: "Kuvar porodice Prezime" })).toBeInTheDocument()
    expect(within(cover).getByText("3 recepta")).toBeInTheDocument()

    const toc = screen.getByRole("region", { name: "Sadržaj" })
    expect(
      within(toc)
        .getAllByRole("heading", { level: 3 })
        .map((heading) => heading.textContent),
    ).toEqual(["Glavno jelo", "Deserti"])
    expect(
      within(toc)
        .getAllByRole("listitem")
        .map((item) => item.textContent),
    ).toEqual(["1Đuveč", "2Prebranac iz rerneBaka", "3Pita sa jabukamaBaka"])

    const pages = screen.getAllByRole("article")
    expect(pages.map((page) => page.getAttribute("aria-label"))).toEqual([
      "1. Đuveč",
      "2. Prebranac iz rerne",
      "3. Pita sa jabukama",
    ])
    expect(within(pages[1]).getByText("Recept: Baka")).toBeInTheDocument()
    expect(within(pages[1]).getByText("Od: Baka Mila")).toBeInTheDocument()
    // Recipes without an origin, and those from before the field, print without the line.
    expect(within(pages[0]).queryByText(/^Od:/)).not.toBeInTheDocument()
    expect(within(pages[1]).getByText("Zapečeni pasulj.")).toBeInTheDocument()
    expect(within(pages[1]).getByText("0,5 kg")).toBeInTheDocument()
    expect(within(pages[1]).getByText(/Pasulj — beli/)).toBeInTheDocument()
    expect(within(pages[1]).getAllByRole("listitem").at(-1)).toHaveTextContent("Zapeći u rerni.")
    // A recipe without a photo has no image at all.
    expect(within(pages[1]).queryByRole("img")).not.toBeInTheDocument()

    await user.clear(screen.getByLabelText("Naslov na prvoj strani"))
    await user.type(screen.getByLabelText("Naslov na prvoj strani"), "Naš kuvar")
    await user.type(screen.getByLabelText(/Posveta/), "Za unuke, za praznike")
    expect(within(cover).getByRole("heading", { name: "Naš kuvar" })).toBeInTheDocument()
    expect(within(cover).getByText("Za unuke, za praznike")).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Štampaj ili sačuvaj PDF" }))
    await waitForPrint(print)

    await user.click(screen.getByRole("button", { name: "Promeni izbor" }))
    expect(screen.getByRole("checkbox", { name: /Pita sa jabukama/ })).toBeChecked()
  })

  it("leaves photos out when asked and when one fails to load", async () => {
    const user = userEvent.setup()
    results["recipes:cookbook"] = [
      book("r1", "Prebranac iz rerne", "Glavno jelo", 2, { imageUrl: "https://slike.example/prebranac.jpg" }),
      book("r2", "Pita sa jabukama", "Deserti", 5, { imageUrl: "https://slike.example/pita.jpg" }),
    ]
    sessionStorage.setItem(
      "bakini-recepti:cookbook",
      JSON.stringify({ ids: ["r1", "r2"], dedication: "", photos: true }),
    )
    window.history.replaceState(null, "", "/#/kuvar")
    render(<SignedInApp />)
    await user.click(await screen.findByRole("button", { name: /Napravi knjižicu/ }))

    const photos = () => document.querySelectorAll(".booklet-photo")
    expect(photos()).toHaveLength(2)
    fireEvent.error(photos()[0])
    expect(photos()).toHaveLength(1)

    await user.click(screen.getByRole("checkbox", { name: "Sa fotografijama" }))
    expect(photos()).toHaveLength(0)
  })

  it("prints the favorites from simple mode in one step", async () => {
    const user = userEvent.setup()
    const print = vi.fn()
    vi.stubGlobal("print", print)
    localStorage.setItem("bakini-recepti:simple-mode", "on")
    results["recipes:list"] = { items: [summary, pita], hasMore: false }
    window.history.replaceState(null, "", "/#/omiljeni")
    render(<SignedInApp />)

    await user.click(await screen.findByRole("button", { name: "Odštampaj omiljene kao knjižicu" }))
    expect(await screen.findByRole("heading", { name: "Kuvar od omiljenih" })).toBeInTheDocument()
    expect(queryArgs["recipes:list"]).toEqual({ favoritesOnly: true, offset: 0, limit: 60 })
    expect(queryArgs["recipes:cookbook"]).toEqual({ ids: ["r1", "r2"] })
    // No picking in simple mode.
    expect(screen.queryByRole("button", { name: "Promeni izbor" })).not.toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Štampaj ili sačuvaj PDF" }))
    await waitForPrint(print)

    // "Nazad" leads back to the favorites.
    await user.click(screen.getByRole("button", { name: "Nazad" }))
    expect(window.location.hash).toBe("#/omiljeni")
    delete document.documentElement.dataset.textSize
  })

  it("makes the simple cookbook from fewer favorites when they are too long together", async () => {
    const user = userEvent.setup()
    localStorage.setItem("bakini-recepti:simple-mode", "on")
    const third = { ...summary, id: "r3", title: "Đuveč" }
    const fourth = { ...summary, id: "r4", title: "Sarma" }
    results["recipes:list"] = { items: [summary, pita, third, fourth], hasMore: false, incomplete: false }
    results["recipes:cookbook"] = new ConvexError({
      code: "VALIDATION_FAILED",
      message: "Izabrani recepti su zajedno predugački za jedan kuvar. Izaberite manje recepata.",
    })
    window.history.replaceState(null, "", "/#/kuvar")
    render(<SignedInApp />)

    expect(await screen.findByRole("alert")).toHaveTextContent("Izabrani recepti su zajedno predugački")
    expect(queryArgs["recipes:cookbook"]).toEqual({ ids: ["r1", "r2", "r3", "r4"] })
    results["recipes:cookbook"] = [book("r1", "Prebranac iz rerne", "Glavno jelo", 2)]
    await user.click(screen.getByRole("button", { name: "Napravi od manje recepata" }))

    expect(queryArgs["recipes:cookbook"]).toEqual({ ids: ["r1", "r2"] })
    expect(await screen.findByRole("button", { name: "Štampaj ili sačuvaj PDF" })).toBeEnabled()
    expect(screen.getByText(/kuvar možda nema sve omiljene/)).toBeInTheDocument()
    delete document.documentElement.dataset.textSize
  })

  it("keeps the way back to the picker when the selection is too long for one cookbook", async () => {
    const user = userEvent.setup()
    results["recipes:cookbook"] = new ConvexError({
      code: "VALIDATION_FAILED",
      message: "Izabrani recepti su zajedno predugački za jedan kuvar. Izaberite manje recepata.",
    })
    sessionStorage.setItem(
      "bakini-recepti:cookbook",
      JSON.stringify({ ids: ["r1", "r2"], dedication: "", photos: true }),
    )
    window.history.replaceState(null, "", "/#/kuvar")
    render(<SignedInApp />)
    await user.click(await screen.findByRole("button", { name: /Napravi knjižicu/ }))

    expect(await screen.findByRole("alert")).toHaveTextContent("Izabrani recepti su zajedno predugački")
    await user.click(screen.getByRole("button", { name: "Promeni izbor" }))
    await user.click(screen.getByRole("checkbox", { name: /Pita sa jabukama/ }))
    expect(screen.getByText(/Izabrano: 1 recept/)).toBeInTheDocument()
  })

  it("says when the simple favorites cookbook may miss some favorites", async () => {
    localStorage.setItem("bakini-recepti:simple-mode", "on")
    results["recipes:list"] = { items: [summary, pita], hasMore: false, incomplete: true }
    window.history.replaceState(null, "", "/#/kuvar")
    render(<SignedInApp />)

    expect(await screen.findByRole("heading", { name: "Kuvar od omiljenih" })).toBeInTheDocument()
    expect(await screen.findByText(/kuvar možda nema sve omiljene/)).toBeInTheDocument()
    delete document.documentElement.dataset.textSize
  })

  it("reads on from the cursor to fill the simple cookbook", async () => {
    localStorage.setItem("bakini-recepti:simple-mode", "on")
    results["recipes:list@0"] = {
      items: [summary],
      hasMore: true,
      incomplete: false,
      cursor: { creationTime: 5, ids: [] },
    }
    results["recipes:list@c5"] = { items: [pita], hasMore: false, incomplete: false, cursor: null }
    window.history.replaceState(null, "", "/#/kuvar")
    render(<SignedInApp />)

    await waitFor(() => expect(queryArgs["recipes:cookbook"]).toEqual({ ids: ["r1", "r2"] }))
    expect(screen.queryByText(/kuvar možda nema sve omiljene/)).not.toBeInTheDocument()
    delete document.documentElement.dataset.textSize
  })

  it("does not say there are no favorites when the reading stopped before them", async () => {
    const user = userEvent.setup()
    localStorage.setItem("bakini-recepti:simple-mode", "on")
    // Every page ends early past very long recipes, before any favorite.
    results["recipes:list"] = { items: [], hasMore: true, incomplete: false, cursor: { creationTime: 5, ids: [] } }
    window.history.replaceState(null, "", "/#/kuvar")
    render(<SignedInApp />)

    expect(await screen.findByRole("heading", { name: "Omiljeni još nisu pronađeni" })).toBeInTheDocument()
    expect(screen.queryByRole("heading", { name: "Još nema omiljenih" })).not.toBeInTheDocument()
    expect(queryArgs["recipes:cookbook"] ?? "skip").toBe("skip")
    await user.click(screen.getByRole("button", { name: "Traži dalje" }))
    expect(await screen.findByRole("heading", { name: "Omiljeni još nisu pronađeni" })).toBeInTheDocument()
    delete document.documentElement.dataset.textSize
  })

  it("offers to read on when the simple cookbook stopped with only part of the favorites", async () => {
    const user = userEvent.setup()
    localStorage.setItem("bakini-recepti:simple-mode", "on")
    // One favorite on the first page, then nine pages that end early past very long recipes.
    results["recipes:list@0"] = {
      items: [summary],
      hasMore: true,
      incomplete: false,
      cursor: { creationTime: 5, ids: [] },
    }
    for (let time = 5; time < 14; time++)
      results[`recipes:list@c${time}`] = {
        items: [],
        hasMore: true,
        incomplete: false,
        cursor: { creationTime: time + 1, ids: [] },
      }
    results["recipes:list@c14"] = { items: [pita], hasMore: false, incomplete: false, cursor: null }
    window.history.replaceState(null, "", "/#/kuvar")
    render(<SignedInApp />)

    await waitFor(() => expect(queryArgs["recipes:cookbook"]).toEqual({ ids: ["r1"] }))
    expect(screen.getByText(/kuvar možda nema sve omiljene/)).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Traži dalje" }))

    await waitFor(() => expect(queryArgs["recipes:cookbook"]).toEqual({ ids: ["r1", "r2"] }))
    expect(screen.queryByText(/kuvar možda nema sve omiljene/)).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Traži dalje" })).not.toBeInTheDocument()
    delete document.documentElement.dataset.textSize
  })

  it("continues the picker past a page that found nothing", async () => {
    const user = userEvent.setup()
    results["recipes:list@0"] = { items: [], hasMore: true, incomplete: false, cursor: { creationTime: 5, ids: [] } }
    results["recipes:list@c5"] = { items: [pita], hasMore: false, incomplete: false, cursor: null }
    window.history.replaceState(null, "", "/#/kuvar")
    render(<SignedInApp />)

    expect(await screen.findByText(/ovde još nema pogodaka/)).toBeInTheDocument()
    expect(screen.queryByRole("heading", { name: "Još nema omiljenih" })).not.toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Učitaj još" }))

    await user.click(await screen.findByRole("checkbox", { name: /Pita sa jabukama/ }))
    expect(screen.getByText(/Izabrano: 1 recept/)).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Učitaj još" })).not.toBeInTheDocument()
  })

  it("lets the picker read on newest first when the title order is cut short, keeping the choice", async () => {
    const user = userEvent.setup()
    // By title the server read only part of the recipes: Pita sa jabukama was left unread.
    results["recipes:list"] = { items: [summary], hasMore: false, incomplete: true, cursor: null }
    window.history.replaceState(null, "", "/#/kuvar")
    render(<SignedInApp />)

    await user.click(await screen.findByRole("checkbox", { name: /Prebranac iz rerne/ }))
    expect(screen.getByText(/po nazivu pregledan samo deo kolekcije/)).toBeInTheDocument()
    results["recipes:list"] = { items: [pita, summary], hasMore: false, incomplete: false, cursor: null }
    await user.click(screen.getByRole("button", { name: "Prikaži od najnovijih" }))

    expect(queryArgs["recipes:list"]).toMatchObject({ favoritesOnly: true, sort: "newest", offset: 0 })
    expect(await screen.findByRole("checkbox", { name: /Pita sa jabukama/ })).not.toBeChecked()
    expect(screen.getByRole("checkbox", { name: /Prebranac iz rerne/ })).toBeChecked()
    expect(screen.getByText(/Izabrano: 1 recept/)).toBeInTheDocument()
    expect(screen.queryByText(/po nazivu pregledan samo deo kolekcije/)).not.toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Poređaj po nazivu" }))
    expect(queryArgs["recipes:list"]).toMatchObject({ sort: "title" })
    expect(screen.queryByRole("button", { name: "Poređaj po nazivu" })).not.toBeInTheDocument()
  })

  it("explains an empty favorites cookbook in simple mode", async () => {
    localStorage.setItem("bakini-recepti:simple-mode", "on")
    results["recipes:list"] = { items: [], hasMore: false }
    window.history.replaceState(null, "", "/#/kuvar")
    render(<SignedInApp />)

    expect(await screen.findByRole("heading", { name: "Još nema omiljenih" })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Štampaj ili sačuvaj PDF" })).not.toBeInTheDocument()
    expect(queryArgs["recipes:cookbook"]).toBe("skip")
    delete document.documentElement.dataset.textSize
  })
})

async function waitForPrint(print: ReturnType<typeof vi.fn>) {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
  expect(print).toHaveBeenCalledTimes(1)
}

describe("without the internet", () => {
  const detail = {
    ...summary,
    description: "Zapečeni pasulj.",
    ownerName: "Bakina kuhinja",
    canEdit: true,
    version: 0,
    ingredients: [{ ingredientId: "i1", name: "Pasulj", quantity: 500, unit: "g", note: null, position: 1 }],
    steps: [{ position: 1, instruction: "Skuvati pasulj." }],
  }

  it("saves the recipes an active member opens, for this account only", async () => {
    results["users:me"] = { id: "u1", displayName: "Mira", status: "ACTIVE", role: "USER" }
    results["recipes:get:r1"] = detail

    render(<SignedInApp />)
    await userEvent.click(screen.getByRole("button", { name: "Prebranac iz rerne" }))

    expect(offlineStore.claimOfflineData).toHaveBeenCalledWith("u1")
    expect(offlineStore.saveOfflineRecipe).toHaveBeenCalledWith(detail)
    expect(offlineStore.clearOfflineData).not.toHaveBeenCalled()
  })

  it("keeps nothing on the device for an account without access", () => {
    results["users:me"] = { id: "u2", displayName: "Mira", status: "PENDING", role: "USER" }

    render(<SignedInApp />)

    expect(offlineStore.clearOfflineData).toHaveBeenCalled()
    expect(offlineStore.claimOfflineData).not.toHaveBeenCalled()
  })

  it("deletes the saved recipes before signing out", async () => {
    results["users:me"] = { id: "u1", displayName: "Mira", status: "PENDING", role: "USER" }

    render(<SignedInApp />)
    // The waiting screen already cleared once; signing out clears again before Clerk signs out.
    offlineStore.clearOfflineData.mockClear()
    await userEvent.click(screen.getByRole("button", { name: "Odjavi se" }))

    expect(offlineStore.clearOfflineData).toHaveBeenCalledTimes(1)
    expect(clerk.signOut).toHaveBeenCalled()
    expect(offlineStore.clearOfflineData.mock.invocationCallOrder[0]).toBeLessThan(
      clerk.signOut.mock.invocationCallOrder.at(-1)!,
    )
  })

  it("shows the saved copy when the connection drops and locks changes", async () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false)
    results["users:me"] = { id: "u1", displayName: "Mira", status: "ACTIVE", role: "USER" }
    offlineStore.readOfflineRecipe.mockImplementation((() => Promise.resolve(detail)) as never)

    render(<SignedInApp />)
    await userEvent.click(screen.getByRole("button", { name: "Prebranac iz rerne" }))

    expect(await screen.findByRole("heading", { name: "Prebranac iz rerne" })).toBeInTheDocument()
    expect(screen.getByText("Niste povezani na internet")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Kuvaj korak po korak" })).toBeEnabled()
    expect(screen.getByRole("button", { name: "Dodaj u omiljene" })).toBeDisabled()
    expect(screen.getByRole("button", { name: "U jelovnik" })).toBeDisabled()
    expect(screen.getByRole("button", { name: "Izmeni recept" })).toBeDisabled()
  })

  it("tells nothing about the connection while online", async () => {
    results["users:me"] = { id: "u1", displayName: "Mira", status: "ACTIVE", role: "USER" }

    render(<SignedInApp />)
    await screen.findByRole("button", { name: "Prebranac iz rerne" })

    expect(screen.queryByText("Niste povezani na internet")).not.toBeInTheDocument()
  })

  it("does not save a new recipe while offline", async () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false)
    results["users:me"] = { id: "u1", displayName: "Mira", status: "ACTIVE", role: "USER" }
    window.location.hash = "#/novi-recept"

    render(<SignedInApp />)

    expect(await screen.findByRole("button", { name: "Sačuvaj recept" })).toBeDisabled()
  })

  it("opens the saved recipes instead of sign-in when started offline", async () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false)

    render(<App convexUrl="https://test.convex.cloud" clerkPublishableKey="pk_test_x" />)

    expect(await screen.findByRole("heading", { name: "Sačuvani recepti" })).toBeInTheDocument()
    expect(offlineStore.listOfflineRecipes).toHaveBeenCalled()
  })
})
