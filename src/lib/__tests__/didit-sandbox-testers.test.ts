import { describe, expect, it } from "vitest";
import { diditConfig, sandboxTesters } from "../didit-sandbox";

const stagingEnv = {
  APP_ENV: "staging",
  VERCEL_ENV: "preview",
  DIDIT_SANDBOX_API_KEY: "sk_test_synthetic",
  DIDIT_SANDBOX_WEBHOOK_SECRET: "synthetic-webhook-secret",
  DIDIT_SANDBOX_WORKFLOW_ID: "92c1f490-776b-48c6-a525-3abd5d9bb8f8",
  DIDIT_SANDBOX_APPLICATION_ID: "9ee7fea9-28c4-4d33-8149-94b28238bfa8",
} as unknown as NodeJS.ProcessEnv;

describe("Didit sandbox testers", () => {
  it("allows only the listed ids", () => {
    const testers = sandboxTesters(" user_a, user_b ,");
    expect(testers?.has("user_a")).toBe(true);
    expect(testers?.has("user_b")).toBe(true);
    expect(testers?.has("user_c")).toBe(false);
  });

  it('allows every user with "*"', () => {
    const testers = sandboxTesters(" * ");
    expect(testers?.has("brand_new_user")).toBe(true);
    expect(testers?.has("")).toBe(false);
  });

  it("stays off when the list is empty or mixes * with ids", () => {
    expect(sandboxTesters(undefined)).toBeNull();
    expect(sandboxTesters(" , ")).toBeNull();
    expect(sandboxTesters("*,user_a")).toBeNull();
  });

  it('turns on for every staging user with "*"', () => {
    const config = diditConfig({ ...stagingEnv, DIDIT_SANDBOX_USER_IDS: "*" });
    expect(config?.testers.has("signed_up_today")).toBe(true);
  });

  it("needs no list, and still follows one that is set", () => {
    expect(diditConfig(stagingEnv)?.testers.has("signed_up_today")).toBe(true);
    expect(diditConfig({ ...stagingEnv, DIDIT_SANDBOX_USER_IDS: "user_a" })?.testers.has("user_b")).toBe(false);
  });

  it("lets only production choose between test and real checks", () => {
    const live = {
      DIDIT_LIVE_API_KEY: "sk_live_synthetic", DIDIT_LIVE_WEBHOOK_SECRET: "live-secret",
      DIDIT_LIVE_WORKFLOW_ID: "0a4e8a0c-6f0e-4d0b-9a43-0d2f4a3a5f10", DIDIT_LIVE_APPLICATION_ID: "f3b7a7f1-0f43-4a5e-8f0e-2b8c0d9f7a11",
    };
    const production = { ...stagingEnv, ...live, VERCEL_ENV: "production", APP_ENV: "production" } as unknown as NodeJS.ProcessEnv;
    expect(diditConfig(production)).toBeNull();
    expect(diditConfig({ ...production, IDENTITY_CHECKS: "sandbox" })).toMatchObject({ mode: "sandbox", apiKey: "sk_test_synthetic" });
    expect(diditConfig({ ...production, IDENTITY_CHECKS: "live" })).toMatchObject({ mode: "live", apiKey: "sk_live_synthetic" });
    expect(diditConfig({ ...production, IDENTITY_CHECKS: "live", DIDIT_LIVE_API_KEY: "sk_test_synthetic" })).toBeNull();
    expect(diditConfig({ ...stagingEnv, ...live, IDENTITY_CHECKS: "live" })).toMatchObject({ mode: "sandbox" });
  });

  it('stays off in production even with "*"', () => {
    expect(diditConfig({ ...stagingEnv, VERCEL_ENV: "production", APP_ENV: "production", DIDIT_SANDBOX_USER_IDS: "*" })).toBeNull();
    expect(diditConfig({ ...stagingEnv, VERCEL_TARGET_ENV: "production", DIDIT_SANDBOX_USER_IDS: "*" })).toBeNull();
  });
});
