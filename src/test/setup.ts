import "@testing-library/jest-dom/vitest"

import { cleanup } from "@testing-library/react"

import { afterEach } from "vitest"

afterEach(() => {
  cleanup()

  // Unsaved recipe drafts live in sessionStorage and the screen lives in the URL hash; never
  // leak either between tests.
  sessionStorage.clear()
  window.history.replaceState(null, "", "/")
})
