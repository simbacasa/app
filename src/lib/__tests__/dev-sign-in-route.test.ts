/** Verify the test endpoint rejects unauthorized requests before any database query. */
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

describe("POST /api/auth/dev/sign-in", () => {
  const code = "an-explicit-test-code";

  it("does not register the endpoint in production even with the correct admin code", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("TEST_SIGN_IN_CODE", code);
    vi.stubEnv("ENABLE_LOCAL_TEST_SIGN_IN", "1");
    for (const userId of ["u_anna", "u_cleo"]) {
      const response = await postSignIn(userId, code);
      expect(response.status).toBe(404);
      expect(response.headers.get("set-cookie")).toBeNull();
    }
  });

  it("does not register the endpoint in development when one-click is turned off and there's no code", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("VERCEL_ENV", "");
    vi.stubEnv("TEST_SIGN_IN_CODE", "");
    vi.stubEnv("ENABLE_LOCAL_TEST_SIGN_IN", "0");
    const response = await postSignIn("u_anna", code);
    expect(response.status).toBe(404);
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it("requires the code on a Vercel Preview, including for demo admins", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("TEST_SIGN_IN_CODE", code);
    vi.stubEnv("ENABLE_LOCAL_TEST_SIGN_IN", "1");
    for (const supplied of ["a-wrong-test-code", undefined]) {
      const response = await postSignIn("u_anna", supplied);
      expect(response.status).toBe(403);
      expect(response.headers.get("set-cookie")).toBeNull();
    }
  });

  it("refuses a wrong or missing code in protected development", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("VERCEL_ENV", "");
    vi.stubEnv("TEST_SIGN_IN_CODE", code);
    vi.stubEnv("ENABLE_LOCAL_TEST_SIGN_IN", "0");
    for (const supplied of ["a-wrong-test-code", undefined]) {
      const response = await postSignIn("u_anna", supplied);
      expect(response.status).toBe(403);
      expect(response.headers.get("set-cookie")).toBeNull();
    }
  });
});
