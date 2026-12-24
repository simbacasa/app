/** Every page checks who is signed in. That must never depend on Telegram answering. */
import { afterEach, expect, it, vi } from "vitest";

vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

it("checks who is signed in without contacting Telegram", async () => {
  vi.stubEnv("DATABASE_URL", "postgres://nobody@127.0.0.1:1/none");
  vi.stubEnv("BETTER_AUTH_SECRET", "test-secret-test-secret-test-secret-123");
  vi.stubEnv("BETTER_AUTH_URL", "http://localhost:4000");
  vi.stubEnv("TELEGRAM", "on");
  vi.stubEnv("TELEGRAM_CLIENT_ID", "4242");
  vi.stubEnv("TELEGRAM_CLIENT_SECRET", "stand-in");
  const request = vi.fn(async () => { throw new TypeError("fetch failed"); });
  vi.stubGlobal("fetch", request);

  const { currentUser } = await import("../session");
  expect(await currentUser()).toBeNull();
  expect(request).not.toHaveBeenCalled();
});
