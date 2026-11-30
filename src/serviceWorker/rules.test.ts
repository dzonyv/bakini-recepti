import { describe, expect, it } from "vitest"

import { precacheList, shellCacheName, staleShellCaches, strategyFor } from "./rules"

const scope = "https://recepti.example/"

const get = (url: string, mode = "cors") => strategyFor({ method: "GET", mode, url }, scope)

describe("service worker rules", () => {
  it("answers the app page network first and bundled files from the cache", () => {
    expect(get("https://recepti.example/", "navigate")).toBe("page")
    expect(get("https://recepti.example/#/recept/r1", "navigate")).toBe("page")
    expect(get("https://recepti.example/assets/index-abc.js")).toBe("asset")
    expect(get("https://recepti.example/assets/nunito-latin-wght-normal-x.woff2")).toBe("asset")
    expect(get("https://recepti.example/demo-images/prebranac.jpg", "no-cors")).toBe("asset")
    expect(get("https://recepti.example/icons/icon-192.png")).toBe("asset")
    expect(get("https://recepti.example/manifest.webmanifest")).toBe("asset")
  })

  it("never answers the version check or itself, so a new release is always seen", () => {
    expect(get("https://recepti.example/version.json")).toBe("network")
    expect(get("https://recepti.example/sw.js")).toBe("network")
  })

  it("saves Convex storage photos and leaves sign-in and the server alone", () => {
    expect(get("https://posh-narwhal-212.convex.cloud/api/storage/0f3a", "no-cors")).toBe("photo")
    expect(get("https://posh-narwhal-212.convex.cloud/api/query")).toBe("network")
    expect(get("https://clerk.example.clerk.accounts.dev/v1/client")).toBe("network")
    expect(get("https://images.example.com/pita.jpg", "no-cors")).toBe("network")
    expect(get("http://evil.convex.cloud.example/api/storage/1")).toBe("network")
  })

  it("passes changes through to the network", () => {
    expect(strategyFor({ method: "POST", mode: "cors", url: "https://recepti.example/assets/x.js" }, scope)).toBe(
      "network",
    )
  })

  it("respects a base path", () => {
    const nested = "https://make.example/app/"

    expect(strategyFor({ method: "GET", mode: "cors", url: "https://make.example/app/assets/a.js" }, nested)).toBe(
      "asset",
    )
    expect(strategyFor({ method: "GET", mode: "navigate", url: "https://make.example/other" }, nested)).toBe("network")
  })

  it("saves the app files and Latin fonts on install, without maps or files read fresh", () => {
    expect(
      precacheList([
        "index.html",
        "index.html",
        "assets/index-abc.js",
        "assets/index-abc.css",
        "assets/index-abc.js.map",
        "assets/nunito-latin-wght-normal-a.woff2",
        "assets/nunito-latin-ext-wght-normal-b.woff2",
        "assets/nunito-cyrillic-wght-normal-c.woff2",
        "demo-images/prebranac.jpg",
        "icons/icon-192.png",
        "manifest.webmanifest",
        "favicon.svg",
        "version.json",
        "sw.js",
        "404.html",
        "robots.txt",
      ]),
    ).toEqual([
      "assets/index-abc.css",
      "assets/index-abc.js",
      "assets/nunito-latin-ext-wght-normal-b.woff2",
      "assets/nunito-latin-wght-normal-a.woff2",
      "demo-images/prebranac.jpg",
      "favicon.svg",
      "icons/icon-192.png",
      "index.html",
      "manifest.webmanifest",
    ])
  })

  it("deletes the app files of previous releases only", () => {
    const current = shellCacheName("v2")

    expect(staleShellCaches(["bakini-shell-v1", current, "bakini-photos", "other"], current)).toEqual([
      "bakini-shell-v1",
    ])
  })
})
