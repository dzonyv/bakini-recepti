import { renderHook } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { api } from "../../convex/_generated/api"
import usePages from "./usePages"

// What useQueries received on each render and what it answers, page by page.
const seen: unknown[] = []

let answers: Record<string, unknown> = {}

vi.mock("convex/react", () => ({
  useQueries: (queries: Record<string, unknown>) => {
    seen.push(queries)
    return answers
  },
}))

const recipe = (id: string) => ({ id })

const key = (item: { id: string }) => item.id

describe("usePages", () => {
  beforeEach(() => {
    seen.length = 0
    answers = {}
  })

  it("keeps the same subscription while the request is unchanged", () => {
    // A fresh `api.recipes.list` proxy and a fresh args object on every render, as in a component.
    const { rerender } = renderHook(({ pages }) => usePages(api.recipes.list, { q: "pita" }, 24, pages, key), {
      initialProps: { pages: 1 },
    })
    rerender({ pages: 1 })
    rerender({ pages: 1 })

    expect(seen).toHaveLength(3)
    expect(seen[1]).toBe(seen[0])
    expect(seen[2]).toBe(seen[0])

    rerender({ pages: 2 })
    expect(seen[3]).not.toBe(seen[0])
    expect(Object.values(seen[3] as Record<string, { args: unknown }>).map((page) => page.args)).toEqual([
      { q: "pita", offset: 0, limit: 24 },
      { q: "pita", offset: 24, limit: 24 },
    ])
  })

  it("joins loaded pages, shows an item once and waits for a page still loading", () => {
    answers = {
      0: { items: [recipe("a"), recipe("b")], hasMore: true },
      1: { items: [recipe("b"), recipe("c")], hasMore: true },
    }
    const { result, rerender } = renderHook(({ pages }) => usePages(api.recipes.list, {}, 2, pages, key), {
      initialProps: { pages: 2 },
    })

    expect(result.current).toEqual({
      items: [recipe("a"), recipe("b"), recipe("c")],
      hasMore: true,
      incomplete: false,
      loadingMore: false,
    })

    rerender({ pages: 3 })
    expect(result.current).toEqual({
      items: [recipe("a"), recipe("b"), recipe("c")],
      hasMore: false,
      incomplete: false,
      loadingMore: true,
    })
  })

  it("continues a page from the cursor the page before it returned", () => {
    const cursor = { creationTime: 5, ids: [] }
    answers = { 0: { items: [recipe("a")], hasMore: true, cursor } }

    const { rerender } = renderHook(({ q }) => usePages(api.recipes.list, { q }, 24, 2, key), {
      initialProps: { q: "pita" },
    })

    const pageArgs = (index: number) =>
      Object.values(seen[index] as Record<string, { args: unknown }>).map((page) => page.args)
    expect(pageArgs(seen.length - 1)).toEqual([
      { q: "pita", offset: 0, limit: 24 },
      { q: "pita", cursor, limit: 24 },
    ])

    // A new search starts over by offset until its first page answers.
    answers = {}
    rerender({ q: "supa" })
    expect(pageArgs(seen.length - 1)).toEqual([
      { q: "supa", offset: 0, limit: 24 },
      { q: "supa", offset: 24, limit: 24 },
    ])
  })

  it("reports when any page was read only partly on the server", () => {
    answers = {
      0: { items: [recipe("a")], hasMore: true, incomplete: false },
      1: { items: [recipe("b")], hasMore: false, incomplete: true },
    }

    const { result } = renderHook(() => usePages(api.recipes.list, {}, 1, 2, key))

    expect(result.current).toMatchObject({ hasMore: false, incomplete: true })
  })

  it("is undefined before the first page and throws a failed page", () => {
    expect(renderHook(() => usePages(api.recipes.list, {}, 24, 1, key)).result.current).toBeUndefined()

    answers = { 0: new Error("server") }
    expect(() => renderHook(() => usePages(api.recipes.list, {}, 24, 1, key))).toThrow("server")
  })
})
