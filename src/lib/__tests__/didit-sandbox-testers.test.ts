import { describe, expect, it } from "vitest";
import { diditSandboxConfig, sandboxTesters } from "../didit-sandbox";

const stagingEnv = {
  APP_ENV: "staging",
  VERCEL_ENV: "preview",
  DIDIT_SANDBOX_ENABLED: "true",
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

  it('rejects a staging wildcard "*"', () => {
    const config = diditSandboxConfig({ ...stagingEnv, DIDIT_SANDBOX_USER_IDS: "*" });
    expect(config).toBeNull();
    const isolated = diditSandboxConfig({ ...stagingEnv, DIDIT_SANDBOX_USER_IDS: "synthetic_user" });
    expect(isolated?.testers.has("synthetic_user")).toBe(true);
    expect(isolated?.testers.has("signed_up_today")).toBe(false);
  });

  it('stays off in production even with "*"', () => {
    expect(diditSandboxConfig({ ...stagingEnv, VERCEL_ENV: "production", APP_ENV: "production", DIDIT_SANDBOX_USER_IDS: "*" })).toBeNull();
    expect(diditSandboxConfig({ ...stagingEnv, VERCEL_TARGET_ENV: "production", DIDIT_SANDBOX_USER_IDS: "*" })).toBeNull();
  });
});
