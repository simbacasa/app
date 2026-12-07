/**
 * Route-level check: on a deployed site with TEST_SIGN_IN_CODE set, the test
 * sign-in endpoint refuses a wrong code and sets no session cookie. Needs no
 * database: the request is refused before any query.
 */
import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("DATABASE_URL", "postgres://nobody@127.0.0.1:1/none");
  vi.stubEnv("BETTER_AUTH_SECRET", "test-secret-test-secret-test-secret-123");
  vi.stubEnv("BETTER_AUTH_URL", "http://localhost:4000");
});
afterEach(() => vi.unstubAllEnvs());

async function postSignIn(userId: string, code?: string) {
  const { getAuth } = await import("../auth");
  return getAuth().handler(new Request("http://localhost:4000/api/auth/dev/sign-in", {
    method: "POST",
    headers: { "content-type": "application/json", origin: "http://localhost:4000" },
    body: JSON.stringify({ userId, code }),
  }));
}

describe("POST /api/auth/dev/sign-in on a deployed site", () => {
  it("refuses a wrong or missing code, without a cookie", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("TEST_SIGN_IN_CODE", "the-right-code");
    for (const code of ["the-wrong-code", undefined]) {
      const response = await postSignIn("u_cleo", code);
      expect(response.status).toBe(403);
      expect(response.headers.get("set-cookie")).toBeNull();
    }
  });

  it("doesn't exist while TEST_SIGN_IN_CODE is unset", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("TEST_SIGN_IN_CODE", "");
    const response = await postSignIn("u_cleo", "anything");
    expect(response.status).toBe(404);
    expect(response.headers.get("set-cookie")).toBeNull();
  });
});
