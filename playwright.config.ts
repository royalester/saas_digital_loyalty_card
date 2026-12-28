import { defineConfig, devices } from "@playwright/test";

/** Uses its own throwaway database, so local sample shops are never touched. */
// Set E2E_PORT when another program is using 3100.
const port = process.env.E2E_PORT ?? "3100";
// Set E2E_DB as well to run two parts of the suite side by side.
const env = { PGLITE_DIR: process.env.E2E_DB ?? "./.data/e2e", APP_SECRET: "e2e-only-secret-e2e-only-secret-000000", APP_URL: `http://localhost:${port}`, DATABASE_URL: "" };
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
    { name: "everyone", testMatch: "everyone.test.ts" },
    // Uses every feature on every plan, once the sample shops are free.
    { name: "audit", testMatch: "audit.test.ts", dependencies: ["admin", "everyone"] },
    // Changes plans and prices for every shop, so it runs last.
    { name: "features", testMatch: "features.test.ts", dependencies: ["audit"] },
    // The laundry with rewards at the 5th and 10th visit. Turns features off for a moment, so it runs alone.
    { name: "laundry", testMatch: "laundry.test.ts", dependencies: ["features"] }],
  webServer: { command: `pnpm exec tsx tests/e2e/prepare.ts && pnpm exec next start -p ${port}`, url: env.APP_URL, env, timeout: 90_000, reuseExistingServer: false },
});
