import { afterEach, describe, expect, it } from "vitest"

import { applySimpleModeLink, readSimpleMode, saveSimpleMode } from "./simpleMode"
import { readTextSize } from "./textSize"

describe("simple mode", () => {
  afterEach(() => {
    delete document.documentElement.dataset.textSize
  })

  it("is off until turned on and is remembered on this device", () => {
    expect(readSimpleMode()).toBe(false)

    saveSimpleMode(true)
    expect(readSimpleMode()).toBe(true)

    saveSimpleMode(false)
    expect(readSimpleMode()).toBe(false)
  })

  it("raises normal text to the larger size, but keeps a size chosen before", () => {
    saveSimpleMode(true)
    expect(readTextSize()).toBe("large")

    saveSimpleMode(false)
    localStorage.setItem("bakini-recepti:text-size", "largest")
    saveSimpleMode(true)
    expect(readTextSize()).toBe("largest")
  })

  it("applies a link once and removes the parameter from the address", () => {
    window.history.replaceState(null, "", "/?prikaz=jednostavan#/omiljeni")

    expect(applySimpleModeLink()).toBe(true)
    expect(window.location.search).toBe("")
    expect(window.location.hash).toBe("#/omiljeni")

    window.history.replaceState(null, "", "/?prikaz=obican")
    expect(applySimpleModeLink()).toBe(false)
    expect(readSimpleMode()).toBe(false)
  })

  it("ignores an unknown value and keeps other parameters", () => {
    saveSimpleMode(true)
    window.history.replaceState(null, "", "/?prikaz=nesto&x=1")

    expect(applySimpleModeLink()).toBe(true)
    expect(window.location.search).toBe("?x=1")
  })
})
