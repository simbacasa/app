import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // Same "@/" alias as tsconfig.json, for lib modules that import the db.
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    // Tests never call the Anthropic API: tests of code that does mock the SDK and set a key.
    env: { ANTHROPIC_API_KEY: "" },
    // The SQL parity test shells out to wrangler for every query, so it takes
    // ~90s. It is excluded from the default run and gets its own script:
    //   npm run test:parity
    // Database integration tests (*.db.test.ts) need a disposable Postgres:
    //   npm run test:db  (see vitest.db.config.mts)
    exclude: ["**/node_modules/**", "**/sql-parity.test.ts", "**/*.db.test.ts"],
  },
});
