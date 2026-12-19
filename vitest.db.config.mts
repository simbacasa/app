import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/**
 * Database integration tests (*.db.test.ts): concurrency of post limits,
 * Telegram post idempotency, account deletion, paid publishing.
 *
 * They need an ISOLATED, disposable Postgres + PostGIS with the migrations
 * applied, given as TEST_DATABASE_URL — never a shared or production one.
 * Every fixture uses ids prefixed "itest_" and is removed afterwards.
 *   TEST_DATABASE_URL=postgres://postgres@localhost:5433/simbacasa_test npm run test:db
 */
const url = process.env.TEST_DATABASE_URL;
if (url && !/@(localhost|127\.0\.0\.1)(:\d+)?\//.test(url) && process.env.TEST_DATABASE_REMOTE_OK !== "1") {
  throw new Error("TEST_DATABASE_URL must point at a local disposable database.");
}

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    include: ["src/**/*.db.test.ts"],
    // Saving a post doesn't call the Anthropic API in tests.
    env: { ANTHROPIC_API_KEY: "", ...(url ? { DATABASE_URL: url, NODE_ENV: "test" } : {}) },
    fileParallelism: false,
    testTimeout: 60_000,
  },
});
