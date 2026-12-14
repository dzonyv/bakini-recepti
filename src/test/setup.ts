import "@testing-library/jest-dom/vitest"

import { cleanup } from "@testing-library/react"

import { afterEach } from "vitest"

import { forgetScreens } from "../lib/screenMemory"

afterEach(() => {
  cleanup()

  // Unsaved recipe drafts live in sessionStorage and the screen lives in the URL hash; never
  // leak either between tests.
  sessionStorage.clear()
  // Tips, "Šta je novo" and the last visit are remembered per device; every test starts fresh.
  localStorage.clear()
  window.history.replaceState(null, "", "/")
  // Lists remembered for "Nazad" live in memory for the whole tab.
  forgetScreens()
})
