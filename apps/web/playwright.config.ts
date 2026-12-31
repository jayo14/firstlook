import { defineConfig, devices } from "@playwright/test";

/**
 * Runs against a full local stack: web, API, worker, PostgreSQL and Redis.
 * The worker must use EMAIL_BACKEND=console, with its log at E2E_MAIL_LOG.
 */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  timeout: 60_000,
  expect: { timeout: 8_000 },
  forbidOnly: Boolean(process.env.CI),
  use: {
    ...devices["Desktop Chrome"],
    baseURL: process.env.SITE_URL ?? "http://localhost:3000",
    channel: process.env.E2E_BROWSER_CHANNEL,
    actionTimeout: 10_000,
    trace: "retain-on-failure",
  },
});
