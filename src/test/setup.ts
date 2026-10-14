import "@testing-library/jest-dom/vitest"

import { cleanup } from "@testing-library/react"

import { afterEach } from "vitest"

afterEach(() => {
  cleanup()

  // Unsaved recipe drafts live in sessionStorage; never leak them between tests.
  sessionStorage.clear()
})
