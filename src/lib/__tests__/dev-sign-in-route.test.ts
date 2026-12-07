/**
 * Route-level regression for SEC-01: with production configuration the test
 * sign-in endpoint doesn't exist, and no session cookie is ever set.
 * Needs no database: the request is refused before any query.
 */
import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";

const LONG_CODE = "x".repeat(32);

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("DATABASE_URL", "postgres://nobody@127.0.0.1:1/none");
  vi.stubEnv("BETTER_AUTH_SECRET", "test-secret-test-secret-test-secret-123");
  vi.stubEnv("BETTER_AUTH_URL", "http://localhost:4000");
});
afterEach(() => vi.unstubAllEnvs());

async function postSignIn(userId: string, code = LONG_CODE) {
  const { getAuth } = await import("../auth");
  return getAuth().handler(new Request("http://localhost:4000/api/auth/dev/sign-in", {
    method: "POST",
    headers: { "content-type": "application/json", origin: "http://localhost:4000" },
    body: JSON.stringify({ userId, code }),
  }));
}

describe("POST /api/auth/dev/sign-in in production", () => {
  it.each([{ VERCEL_ENV: "production" }, { APP_ENV: "production" }])(
    "answers 404 without a cookie on %o, even with every test setting present",
    async (prod) => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("TEST_SIGN_IN_CODE", LONG_CODE);
      vi.stubEnv("ALLOW_TEST_SIGN_IN", "true");
      for (const [k, v] of Object.entries(prod)) vi.stubEnv(k, v);
      for (const id of ["u_anna", "u_cleo"]) {
        const response = await postSignIn(id);
        expect(response.status).toBe(404);
        expect(response.headers.get("set-cookie")).toBeNull();
      }
    },
  );

  it("is also absent on a deployment with only the old TEST_SIGN_IN_CODE setting", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("TEST_SIGN_IN_CODE", LONG_CODE);
    vi.stubEnv("ALLOW_TEST_SIGN_IN", "");
    const response = await postSignIn("u_anna");
    expect(response.status).toBe(404);
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it("control: on an isolated preview with both settings the route exists (wrong code → 403)", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("TEST_SIGN_IN_CODE", LONG_CODE);
    vi.stubEnv("ALLOW_TEST_SIGN_IN", "true");
    const response = await postSignIn("u_cleo", "y".repeat(32));
    expect(response.status).toBe(403);
    expect(response.headers.get("set-cookie")).toBeNull();
  });
});
