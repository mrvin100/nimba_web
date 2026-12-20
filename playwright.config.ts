import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end flows, one spec per actor, run in the order a dossier travels
 * (admin → DRI → DCM → DRC → DCM → comité → DCM). They need the whole stack up:
 * the web app (E2E_BASE_URL), the API (E2E_API_URL) and Mailpit (E2E_MAILPIT_URL)
 * for the invitation e-mails, plus E2E_ADMIN_PASSWORD and E2E_PASSWORD for the
 * accounts the flows create (8 characters or more). Specs share state through e2e/.state.json, and each
 * one first brings the dossier to the stage it needs through the API, so one
 * actor's failure does not hide the screens of the next.
 */
export default defineConfig({
  testDir: "./e2e/specs",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 120_000,
  expect: { timeout: 15_000 },
  forbidOnly: !!process.env.CI,
  reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report" }]],
  outputDir: "test-results",
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    locale: "fr-FR",
    timezoneId: "Africa/Conakry",
    viewport: { width: 1440, height: 900 },
    // Date pickers follow the browser's language, not the page locale.
    launchOptions: { args: ["--lang=fr-FR"] },
    actionTimeout: 20_000,
    navigationTimeout: 30_000,
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } }],
});
