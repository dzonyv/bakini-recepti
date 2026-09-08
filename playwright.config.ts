import { defineConfig, devices } from "@playwright/test"

// Run against a disposable, seeded PostgreSQL-backed local backend.

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  timeout: 60000,
  retries: 0,

  use: {
    baseURL: "http://127.0.0.1:18443",
    trace: "off",
    screenshot: "only-on-failure",
  },

  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },

    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],

  webServer: {
    command: "pnpm dev",
    url: "http://127.0.0.1:18443",
    reuseExistingServer: false,

    env: {
      PORT: "18443",
      API_PROXY_TARGET: process.env.E2E_API_TARGET || "http://localhost:8080",
    },
  },
})
