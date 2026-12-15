import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { hashHqPassword, hqTestOrigin, verifyHqPassword } from "../hq-policy.mjs";

const isolated = {
  NODE_ENV: "development",
  HQ_SYNTHETIC_TEST: "true",
  BETTER_AUTH_URL: "http://127.0.0.1:4016",
  DATABASE_URL: "postgres://127.0.0.1/simbacasa_hq_test",
};

describe("HQ isolation", () => {
  it("recognises the explicitly enabled loopback fixture environment", () => {
    expect(hqTestOrigin(isolated)?.origin).toBe("http://127.0.0.1:4016");
  });

  it.each([
    { NODE_ENV: "production" },
    { VERCEL_ENV: "production" },
    { APP_ENV: "production" },
    { HQ_SYNTHETIC_TEST: "" },
    { BETTER_AUTH_URL: "https://simbacasa.com" },
    { DATABASE_URL: "postgres://127.0.0.1/simbacasa" },
    { DATABASE_URL: "postgres://db.example.invalid/simbacasa_hq_test" },
    { TELEGRAM_BOT_TOKEN: "configured" },
    { STRIPE_SECRET_KEY: "configured" },
    { R2_SECRET_ACCESS_KEY: "configured" },
  ])("rejects unsafe configuration %o", patch => {
    expect(hqTestOrigin({ ...isolated, ...patch })).toBeNull();
  });

  it("salts passwords and rejects mismatched credentials", async () => {
    const password = randomBytes(24).toString("base64url");
    const stored = await hashHqPassword(password);
    expect(stored).not.toContain(password);
    await expect(verifyHqPassword(password, stored)).resolves.toBe(true);
    await expect(verifyHqPassword(password.slice(1), stored)).resolves.toBe(false);
    await expect(verifyHqPassword(password, null)).resolves.toBe(false);
  }, 20_000);
});
