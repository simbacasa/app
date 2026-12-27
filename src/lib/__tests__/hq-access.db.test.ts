/**
 * What an HQ session allows after sign-in: it ends after four hours, and at once
 * when the account is blocked. Real database, fake cookies.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { hasTestDatabase, testSql } from "@/test/db-fixtures";

const jar = new Map<string, string>();
let host = "hq.itest-access.example";
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ host, origin: "https://" + host }),
  cookies: async () => ({ get: (name: string) => (jar.has(name) ? { value: jar.get(name) } : undefined),
    set: (name: string, value: string) => jar.set(name, value) }),
}));

const domain = "itest-access.example";
const email = "ana@" + domain;

describe.skipIf(!hasTestDatabase)("HQ access after sign-in", () => {
  const sql = testSql();
  const cleanup = () => sql`DELETE FROM users WHERE id IN (SELECT user_id FROM hq_accounts WHERE email LIKE ${"%@" + domain})`;
  const signIn = async () => {
    const hq = await import("@/lib/hq-session");
    await hq.issueFederatedHqSession({ issuer: "https://accounts.google.com", subject: "itest-access-ana", email, mfaAt: new Date() });
    return hq;
  };

  beforeAll(() => {
    const url = new URL(process.env.DATABASE_URL!);
    vi.stubEnv("BETTER_AUTH_URL", "https://" + domain);
    vi.stubEnv("HQ_ORIGIN", "https://hq." + domain);
    vi.stubEnv("HQ_ACCESS_MODE", "oidc");
    vi.stubEnv("HQ_OIDC_PROVIDER", "google");
    vi.stubEnv("HQ_OIDC_ISSUER", "https://accounts.google.com");
    vi.stubEnv("HQ_GOOGLE_HOSTED_DOMAIN", domain);
    vi.stubEnv("HQ_DATABASE_HOST", url.host);
    vi.stubEnv("HQ_DATABASE_NAME", decodeURIComponent(url.pathname.slice(1)));
    vi.stubEnv("HQ_WRITE_ENABLED", "true");
    vi.stubEnv("HQ_SYNTHETIC_TEST", "false");
  });
  beforeEach(async () => { jar.clear(); host = "hq." + domain; await cleanup(); });
  afterAll(async () => { await cleanup(); vi.unstubAllEnvs(); await sql.end(); });

  it("lasts four hours and no longer", async () => {
    const hq = await signIn();
    expect((await hq.currentHqAdmin())?.email).toBe(email);
    const [left] = await sql`SELECT extract(epoch FROM s.expires_at - now())::int AS seconds FROM hq_sessions s
      JOIN hq_accounts a ON a.user_id = s.user_id WHERE a.email = ${email}`;
    expect(left.seconds).toBeGreaterThan(4 * 3600 - 60);
    expect(left.seconds).toBeLessThanOrEqual(4 * 3600);
    await sql`UPDATE hq_sessions SET expires_at = now() - interval '1 second'
      WHERE user_id = (SELECT user_id FROM hq_accounts WHERE email = ${email})`;
    expect(await hq.currentHqAdmin()).toBeNull();
  });

  it("ends at once when the account is blocked", async () => {
    const hq = await signIn();
    await sql`UPDATE hq_accounts SET disabled = true WHERE email = ${email}`;
    expect(await hq.currentHqAdmin()).toBeNull();
    await expect(hq.requireHqWrite()).rejects.toThrow();
  });

  it("keeps owner actions from a reviewer", async () => {
    const hq = await signIn();
    await sql`UPDATE hq_accounts SET role = 'reviewer' WHERE email = ${email}`;
    expect((await hq.requireHqWrite()).role).toBe("reviewer");
    await expect(hq.requireHqWrite(true)).rejects.toThrow();
  });

  it("does nothing on the member site, even with the same cookie", async () => {
    const hq = await signIn();
    host = domain;
    expect(await hq.currentHqAdmin()).toBeNull();
  });

  it("gives nobody access without a session", async () => {
    const hq = await import("@/lib/hq-session");
    expect(await hq.currentHqAdmin()).toBeNull();
    jar.set("__Host-simbacasa-hq", "a".repeat(64));
    expect(await hq.currentHqAdmin()).toBeNull();
  });
});
