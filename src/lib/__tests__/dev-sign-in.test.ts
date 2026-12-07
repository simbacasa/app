import { describe, it, expect, vi, afterEach } from "vitest";
import {
  isDevSignInEnabled, testSignInNeedsCode, testSignInRefusal, isProductionDeployment,
} from "../dev-sign-in";

const LONG_CODE = "x".repeat(32);

afterEach(() => vi.unstubAllEnvs());

function env(vars: Record<string, string | undefined>) {
  for (const k of ["NODE_ENV", "VERCEL_ENV", "APP_ENV", "TEST_SIGN_IN_CODE", "ALLOW_TEST_SIGN_IN"]) {
    vi.stubEnv(k, vars[k] ?? "");
  }
}

describe("test sign-in", () => {
  it("is on, without a code, under next dev", () => {
    env({ NODE_ENV: "development" });
    expect(isDevSignInEnabled()).toBe(true);
    expect(testSignInNeedsCode()).toBe(false);
  });

  it("is off on a deployment unless explicitly allowed with a long code", () => {
    env({ NODE_ENV: "production" });
    expect(isDevSignInEnabled()).toBe(false);
    env({ NODE_ENV: "production", TEST_SIGN_IN_CODE: LONG_CODE });
    expect(isDevSignInEnabled()).toBe(false); // the code alone no longer switches it on
    env({ NODE_ENV: "production", TEST_SIGN_IN_CODE: "short", ALLOW_TEST_SIGN_IN: "true" });
    expect(isDevSignInEnabled()).toBe(false);
  });

  it("works on an isolated preview with both settings, and needs the code", () => {
    env({ NODE_ENV: "production", VERCEL_ENV: "preview", TEST_SIGN_IN_CODE: LONG_CODE, ALLOW_TEST_SIGN_IN: "true" });
    expect(isDevSignInEnabled()).toBe(true);
    expect(testSignInNeedsCode()).toBe(true);
  });

  describe("production configuration (regression for SEC-01)", () => {
    it.each([
      { VERCEL_ENV: "production" },
      { APP_ENV: "production" },
    ])("is off on %o even with every test setting present", (prod) => {
      env({ NODE_ENV: "production", TEST_SIGN_IN_CODE: LONG_CODE, ALLOW_TEST_SIGN_IN: "true", ...prod });
      expect(isProductionDeployment()).toBe(true);
      expect(isDevSignInEnabled()).toBe(false);
    });

    it("is off in production even if NODE_ENV claims development", () => {
      env({ NODE_ENV: "development", VERCEL_ENV: "production", TEST_SIGN_IN_CODE: LONG_CODE, ALLOW_TEST_SIGN_IN: "true" });
      expect(isDevSignInEnabled()).toBe(false);
      expect(testSignInNeedsCode()).toBe(true);
    });
  });

  describe("who it may sign in as", () => {
    it("allows the seed admin only under next dev", () => {
      env({ NODE_ENV: "development" });
      expect(testSignInRefusal({ isAdmin: true }, 0)).toBeNull();
    });

    it("never signs in an admin outside next dev", () => {
      env({ NODE_ENV: "production", VERCEL_ENV: "preview", TEST_SIGN_IN_CODE: LONG_CODE, ALLOW_TEST_SIGN_IN: "true" });
      expect(testSignInRefusal({ isAdmin: true }, 0)).toMatch(/admin/);
      expect(testSignInRefusal({ isAdmin: false }, 1)).toMatch(/seed members/);
      expect(testSignInRefusal({ isAdmin: false }, 0)).toBeNull();
    });
  });
});
