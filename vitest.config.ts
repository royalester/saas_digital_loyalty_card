import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      "server-only": fileURLToPath(new URL("./tests/empty.ts", import.meta.url)),
    },
  },
  test: { environment: "node", hookTimeout: 60_000, testTimeout: 20_000, include: ["tests/{unit,integration}/**/*.test.ts"], env: { APP_SECRET: "test-secret-test-secret-test-secret-0000" } },
});
