import { defineConfig, devices } from "@playwright/test";

/** Uses its own throwaway database, so local sample shops are never touched. */
const env = { PGLITE_DIR: "./.data/e2e", APP_SECRET: "e2e-only-secret-e2e-only-secret-000000", APP_URL: "http://localhost:3100", DATABASE_URL: "" };
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  workers: 3,
  fullyParallel: true,
  use: { baseURL: env.APP_URL, channel: process.env.CI ? undefined : "chrome", trace: "retain-on-failure", ...devices["Pixel 7"], ...(process.env.CI ? {} : { channel: "chrome" }) },
  // The owner test changes a sample shop, so it runs after the journeys.
  projects: [{ name: "journeys", testMatch: "journey.test.ts" }, { name: "owner", testMatch: "owner.test.ts", dependencies: ["journeys"] },
    { name: "admin", testMatch: "admin.test.ts", dependencies: ["owner"] },
    // Real-user mistakes, sizes, languages, tours and accessibility, on a shop the others barely use.
    { name: "everyone", testMatch: "everyone.test.ts" }],
  webServer: { command: "pnpm exec tsx tests/e2e/prepare.ts && pnpm exec next start -p 3100", url: env.APP_URL, env, timeout: 90_000, reuseExistingServer: false },
});
