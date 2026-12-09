import { describe, it, expect, vi, afterEach } from "vitest";
import { isDevSignInEnabled } from "../dev-sign-in";

afterEach(() => vi.unstubAllEnvs());

describe("test sign-in", () => {
  it("requires an explicit development code of at least 16 characters", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("VERCEL_ENV", "");
    vi.stubEnv("ENABLE_LOCAL_TEST_SIGN_IN", "0"); // one-click off: only the code counts
    for (const code of ["", "short"]) {
      vi.stubEnv("TEST_SIGN_IN_CODE", code);
      expect(isDevSignInEnabled()).toBe(false);
    }
    vi.stubEnv("TEST_SIGN_IN_CODE", "a-long-test-code");
    expect(isDevSignInEnabled()).toBe(true);
  });

  it("is on by default for local development, and can be turned off", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("VERCEL_ENV", "");
    vi.stubEnv("TEST_SIGN_IN_CODE", "");
    vi.stubEnv("ENABLE_LOCAL_TEST_SIGN_IN", "");
    vi.stubEnv("BETTER_AUTH_URL", "http://localhost:4000");
    expect(isDevSignInEnabled()).toBe(true);
    vi.stubEnv("ENABLE_LOCAL_TEST_SIGN_IN", "0");
    expect(isDevSignInEnabled()).toBe(false);
  });

  it("allows one-click development only with a loopback auth URL", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("VERCEL_ENV", "");
    vi.stubEnv("TEST_SIGN_IN_CODE", "");
    vi.stubEnv("ENABLE_LOCAL_TEST_SIGN_IN", "");
    vi.stubEnv("BETTER_AUTH_URL", "https://example.com");
    expect(isDevSignInEnabled()).toBe(false);
    vi.stubEnv("BETTER_AUTH_URL", "http://localhost:4000");
    expect(isDevSignInEnabled()).toBe(true);
    vi.stubEnv("VERCEL_ENV", "preview");
    expect(isDevSignInEnabled()).toBe(false);
  });

  it("permits explicitly configured Vercel Preview deployments", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("TEST_SIGN_IN_CODE", "");
    expect(isDevSignInEnabled()).toBe(false);
    vi.stubEnv("TEST_SIGN_IN_CODE", "a-long-test-code");
    expect(isDevSignInEnabled()).toBe(true);
  });

  it("is off in production even with a code", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL_ENV", "");
    vi.stubEnv("TEST_SIGN_IN_CODE", "a-long-test-code");
    expect(isDevSignInEnabled()).toBe(false);
  });

  it("is off for a production deployment even with development mode set", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("TEST_SIGN_IN_CODE", "a-long-test-code");
    expect(isDevSignInEnabled()).toBe(false);
  });
});
