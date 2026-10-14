import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { getFunctionName } from "convex/server"
import { ConvexError } from "convex/values"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { SignedInApp } from "./ConvexRoot"
import { srLatin, toLatin } from "./latin"

// Convex and Clerk are replaced by in-memory fakes keyed by function name.
const results: Record<string, unknown> = {}

vi.mock("convex/react", () => ({
  useQuery: (reference: unknown, args?: { id?: string }) => {
    const name = getFunctionName(reference as never)
    const value = results[name === "recipes:get" ? `recipes:get:${args?.id}` : name]
    if (value instanceof Error) throw value
    return value
  },
  useMutation: () => vi.fn(() => Promise.resolve("user-id")),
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
  results["categories:list"] = [summary.category]
  results["recipes:list"] = { items: [summary], hasMore: false }
})

describe("Convex family app", () => {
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

describe("Serbian Latin localization", () => {
  it("transliterates Cyrillic, including two-letter sounds", () => {
    expect(toLatin("Копирај љубав, њива, џем")).toBe("Kopiraj ljubav, njiva, džem")
    expect(JSON.stringify(srLatin)).not.toMatch(/[Ѐ-ӿ]/)
  })
})
