import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createUser, hasTestDatabase, testSql, cleanup } from "@/test/db-fixtures";
import { POST as submit, GET as prefill } from "@/app/api/support/route";
import { POST as update } from "@/app/api/admin/support/route";
import { retrySupportNotifications } from "@/lib/support-notifications";
import { ForbiddenError } from "@/lib/session";

const session = vi.hoisted(() => ({ user: vi.fn(), hq: vi.fn(), jobs: [] as (() => Promise<void>)[] }));
vi.mock("next/server", async original => ({ ...await original<typeof import("next/server")>(),
  after: (job: () => Promise<void>) => session.jobs.push(job) }));
vi.mock("@/lib/session", async original => ({ ...await original<typeof import("@/lib/session")>(), currentUser: session.user }));
vi.mock("@/lib/hq-session", () => ({ requireHqWrite: session.hq }));

const applicant = "itest_contact_applicant";
const request = (body: object, origin = "http://localhost") => new Request("http://localhost/api/support", {
  method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify(body),
});
const contact = (overrides = {}) => ({ id: randomUUID(), topic: "general", message: "Synthetic contact test",
  email: "support-test@example.test", ...overrides });

describe.skipIf(!hasTestDatabase)("support and reports", () => {
  const sql = hasTestDatabase ? testSql() : null!;
  beforeAll(async () => {
    await cleanup(sql);
    await createUser(sql, applicant);
    await sql`UPDATE users SET member_status='pending' WHERE id = ${applicant}`;
    vi.stubEnv("BETTER_AUTH_URL", "http://localhost");
    vi.stubEnv("BETTER_AUTH_SECRET", "synthetic-local-support-test");
    vi.stubEnv("APP_ENV", "staging");
    vi.stubEnv("STAGING_TRANSACTIONAL_EMAIL_RECIPIENTS", "hello@simbacasa.com");
    vi.stubEnv("ZEPTOMAIL_SEND_TOKEN", "synthetic-provider-token");
  });

  afterAll(async () => {
    await sql`DELETE FROM billing_email_dispatches WHERE key LIKE 'support:contact:%'`;
    await sql`DELETE FROM support_requests WHERE reply_email LIKE '%@example.test'`;
    await sql`DELETE FROM support_rate_limits`;
    await cleanup(sql);
    await sql.end();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("accepts guest contact once, rejects malformed or cross-origin input and limits spam", async () => {
    session.user.mockResolvedValue(null);
    const input = contact();
    expect((await prefill()).headers.get("Cache-Control")).toBe("private, no-store");
    expect((await submit(request(input, "https://another.example"))).status).toBe(403);
    expect((await submit(request(contact({ email: "invalid" })))).status).toBe(400);
    expect((await submit(request(contact({ website: "spam" })))).status).toBe(200);
    expect((await submit(request(input))).status).toBe(200);
    expect((await submit(request(input))).status).toBe(200);
    expect(await sql`SELECT account_id, reply_email FROM support_requests WHERE id = ${input.id}`)
      .toEqual([{ account_id: null, reply_email: input.email }]);
    for (let i = 0; i < 4; i++) expect((await submit(request(contact()))).status).toBe(200);
    expect((await submit(request(contact()))).status).toBe(429);
  });

  it("saves nothing when the bot check fails", async () => {
    session.user.mockResolvedValue(null);
    vi.stubEnv("NEXT_PUBLIC_TURNSTILE_SITE_KEY", "site");
    vi.stubEnv("TURNSTILE_SECRET_KEY", "secret");
    const input = contact();
    expect((await submit(request(input))).status).toBe(403);
    vi.stubEnv("TURNSTILE_SECRET_KEY", "");
    expect(await sql`SELECT id FROM support_requests WHERE id = ${input.id}`).toEqual([]);
  });

  it("links applicants, keeps staff writes owner-only and recovers a credit-expired notification without resending accepted mail", async () => {
    session.jobs.length = 0;
    session.user.mockResolvedValue({ id: applicant, accountEmail: "applicant@example.test" });
    expect(await (await prefill()).json()).toEqual({ email: "applicant@example.test" });
    const input = contact({ topic: "technical", context: "identity", email: "applicant@example.test" });
    const provider = vi.fn()
      .mockResolvedValueOnce(Response.json({ error: { code: "TM_3501", details: [{ code: "LE_101" }] } }, { status: 400 }))
      .mockImplementation(async () => Response.json({ request_id: "synthetic-accepted" }));
    vi.stubGlobal("fetch", provider);

    expect((await submit(request(input))).status).toBe(200);
    expect(session.jobs).toHaveLength(1);
    await session.jobs[0]();
    const [retry] = await sql`SELECT state FROM billing_email_dispatches WHERE key = ${"support:contact:" + input.id}`;
    expect(retry.state).toBe("retry-credits");
    await sql`UPDATE billing_email_dispatches SET retry_at = now() - interval '1 minute' WHERE key = ${"support:contact:" + input.id}`;
    await Promise.all([retrySupportNotifications(), retrySupportNotifications()]);
    const [saved] = await sql`SELECT account_id, context, notified_at FROM support_requests WHERE id = ${input.id}`;
    expect(saved).toMatchObject({ account_id: applicant, context: "identity", notified_at: expect.any(Date) });
    const attempts = provider.mock.calls.filter(call => JSON.parse(call[1].body).client_reference === "support:contact:" + input.id);
    expect(attempts).toHaveLength(2);
    expect(JSON.parse(attempts[0][1].body).idempotency_key).toBe(JSON.parse(attempts[1][1].body).idempotency_key);
    for (const [, init] of provider.mock.calls) {
      expect(JSON.parse(init.body).to).toEqual([{ email_address: expect.objectContaining({ address: "hello@simbacasa.com" }) }]);
      expect(init.body).not.toContain(input.message);
      expect(init.body).not.toContain(input.email);
    }

    const change = { kind: "contact", id: input.id, status: "resolved", notes: "Synthetic private note." };
    session.hq.mockRejectedValueOnce(new ForbiddenError());
    expect((await update(request(change))).status).toBe(403);
    session.hq.mockResolvedValue({ id: "local-owner", role: "owner" });
    expect((await update(request(change))).status).toBe(200);
    expect(session.hq).toHaveBeenLastCalledWith(true);
    expect(await sql`SELECT status, notes FROM support_requests WHERE id = ${input.id}`)
      .toEqual([{ status: change.status, notes: change.notes }]);
    await sql`DELETE FROM users WHERE id = ${applicant}`;
    expect(await sql`SELECT id FROM support_requests WHERE id = ${input.id}`).toHaveLength(0);
  });
});
