/**
 * HQ staff come from the Google organisation: a verified account in the
 * staff domain is enrolled on its first sign-in. Real database, fake cookies.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { hasTestDatabase, testSql } from "@/test/db-fixtures";

const jar = new Map<string, string>();
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ host: "hq.itest.example", origin: "https://hq.itest.example" }),
  cookies: async () => ({ get: (name: string) => (jar.has(name) ? { value: jar.get(name) } : undefined),
    set: (name: string, value: string) => jar.set(name, value) }),
}));

const domain = "itest.example";
const issuer = "https://accounts.google.com";
const person = (local: string, subject = "itest-sub-" + local) =>
  ({ issuer, subject, email: `${local}@${domain}`, mfaAt: new Date() });

describe.skipIf(!hasTestDatabase)("HQ staff from the Google organisation", () => {
  const sql = testSql();
  const cleanup = async () => {
    await sql`DELETE FROM users WHERE id IN (SELECT user_id FROM hq_accounts WHERE email LIKE ${"%@" + domain})`;
  };

  beforeAll(async () => {
    const url = new URL(process.env.DATABASE_URL!);
    vi.stubEnv("BETTER_AUTH_URL", "https://itest.example");
    vi.stubEnv("HQ_ORIGIN", "https://hq.itest.example");
    vi.stubEnv("HQ_ACCESS_MODE", "oidc");
    vi.stubEnv("HQ_OIDC_PROVIDER", "google");
    vi.stubEnv("HQ_GOOGLE_HOSTED_DOMAIN", domain);
    vi.stubEnv("HQ_DATABASE_HOST", url.host);
    vi.stubEnv("HQ_DATABASE_NAME", decodeURIComponent(url.pathname.slice(1)));
    vi.stubEnv("HQ_SYNTHETIC_TEST", "false");
    await cleanup();
  });
  beforeEach(() => jar.clear());
  afterAll(async () => { await cleanup(); vi.unstubAllEnvs(); await sql.end(); });

  it("enrols a verified organisation account as owner on first sign-in, once", async () => {
    const { issueFederatedHqSession } = await import("@/lib/hq-session");
    await issueFederatedHqSession(person("ana"));
    await issueFederatedHqSession(person("ana"));
    const rows = await sql`SELECT role, oidc_subject FROM hq_accounts WHERE email = ${"ana@" + domain}`;
    expect(rows).toEqual([{ role: "owner", oidc_subject: "itest-sub-ana" }]);
    expect(jar.size).toBe(1);
  });

  it("keeps out other domains, disabled staff and a reused address", async () => {
    const { issueFederatedHqSession } = await import("@/lib/hq-session");
    await expect(issueFederatedHqSession({ ...person("eve"), email: "eve@elsewhere.example" })).rejects.toThrow();

    await issueFederatedHqSession(person("bo"));
    await sql`UPDATE hq_accounts SET disabled = true WHERE email = ${"bo@" + domain}`;
    await expect(issueFederatedHqSession(person("bo"))).rejects.toThrow();
    await expect(issueFederatedHqSession(person("bo", "itest-sub-someone-new"))).rejects.toThrow();
    expect(await sql`SELECT 1 FROM hq_accounts WHERE email = ${"bo@" + domain}`).toHaveLength(1);
  });
});
