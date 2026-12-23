import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, createListing, createRequest, createUser, hasTestDatabase, testSql } from "@/test/db-fixtures";
import { POST as report } from "@/app/api/reports/route";
import { POST as moderate } from "@/app/api/admin/route";
import { UnauthorizedError } from "@/lib/session";

vi.mock("next/server", async original => ({
  ...await original<typeof import("next/server")>(),
  after: () => undefined,
}));

const reporter = "itest_reporter";
const staff = "itest_report_moderator";
const auth = vi.hoisted(() => ({ member: vi.fn(), hq: vi.fn(), audit: vi.fn() }));

vi.mock("@/lib/session", async (original) => ({
  ...await original<typeof import("@/lib/session")>(),
  requireUser: auth.member,
}));

vi.mock("@/lib/hq-session", () => ({
  requireHqWrite: auth.hq, hqCanWrite: () => true,
  recordHqAudit: auth.audit, recordHqOutcome: vi.fn(), requireHqIdentityAccess: vi.fn(),
}));

const request = (body: object) => new Request("http://localhost", { method: "POST", headers: { origin: "http://localhost" }, body: JSON.stringify(body) });

describe.skipIf(!hasTestDatabase)("listing reports", () => {
  const sql = hasTestDatabase ? testSql() : null!;
  let listingId: number;
  let searchId: number;
  beforeAll(async () => {
    await cleanup(sql);
    await createUser(sql, reporter);
    await createUser(sql, "itest_report_host");
    listingId = await createListing(sql, "itest_report_host", "published");
    searchId = await createRequest(sql, "itest_report_host", "open");
    await sql`UPDATE listings SET launch_entitled = true WHERE id = ${listingId}`;
    await sql`UPDATE housing_requests SET launch_entitled = true WHERE id = ${searchId}`;
    const { getDb } = await import("@/db");
    const { users } = await import("@/db/schema");
    const { eq } = await import("drizzle-orm");
    auth.member.mockResolvedValue(await getDb().query.users.findFirst({ where: eq(users.id, reporter) }));
    vi.stubEnv("BETTER_AUTH_URL", "http://localhost");
  });
  beforeEach(() => {
    // This suite tests report handling, with a fresh quota for each scenario.
    vi.stubEnv("BETTER_AUTH_SECRET", `synthetic-support-${crypto.randomUUID()}`);
  });
  afterAll(async () => {
    await sql`DELETE FROM reports WHERE member_report AND reporter_id = ${reporter}`;
    await cleanup(sql);
    await sql.end();
    vi.unstubAllEnvs();
  });

  it("validates the target category and written explanation before inserting", async () => {
    expect((await report(request({ kind: "search", listingId: searchId, category: "unfair_price" }))).status).toBe(400);
    expect((await report(request({ kind: "offer", listingId, category: "other", details: "  " }))).status).toBe(400);
    expect((await report(request({ kind: "offer", listingId: 2_147_483_647, category: "scam" }))).status).toBe(404);
    auth.member.mockRejectedValueOnce(new UnauthorizedError());
    expect((await report(request({ kind: "offer", listingId, category: "scam" }))).status).toBe(401);
  });

  it("deduplicates reports independently for offers and searches and records an HQ decision", async () => {
    for (const body of [
      { kind: "offer", listingId, category: "unfair_price" },
      { kind: "search", listingId: searchId, category: "other", details: "Synthetic evidence" },
    ]) {
      const responses = await Promise.all([report(request(body)), report(request(body))]);
      for (const response of responses) expect(await response.json()).toEqual({ ok: true });
    }
    const rows = await sql`select id, listing_id, request_id, category, reason from reports where reporter_id=${reporter} order by category`;
    expect(rows).toEqual([
      expect.objectContaining({ listing_id: null, request_id: searchId, category: "other", reason: "Synthetic evidence" }),
      expect.objectContaining({ listing_id: listingId, request_id: null, category: "unfair_price", reason: "" }),
    ]);
    const decision = { action: "resolve-report", reportId: rows[0].id, reason: "Reviewed the search details." };
    auth.hq.mockResolvedValueOnce({ id: staff, role: "reviewer" });
    expect((await moderate(request(decision))).status).toBe(403);
    auth.hq.mockResolvedValue({ id: staff, role: "owner" });
    expect((await moderate(request(decision))).status).toBe(200);
    expect(auth.audit).toHaveBeenCalledWith(staff, "resolve-report:requested", String(decision.reportId), decision.reason);
    expect((await moderate(request(decision))).status).toBe(409);
    expect(await sql`select status from reports where id=${decision.reportId}`).toEqual([{ status: "actioned" }]);
  });
  it("accepts a taken or unanswered post without a written explanation", async () => {
    await sql`DELETE FROM reports WHERE reporter_id = ${reporter}`;
    for (const body of [{ kind: "offer", listingId }, { kind: "search", listingId: searchId }]) {
      expect((await report(request({ ...body, category: "outdated" }))).status).toBe(200);
    }
    expect(await sql`SELECT category, reason FROM reports WHERE reporter_id = ${reporter}`)
      .toEqual([{ category: "outdated", reason: "" }, { category: "outdated", reason: "" }]);
  });
  it("records confidential member reports once and rejects self-reports", async () => {
    const input = { kind: "member", memberId: "itest_report_host", details: "Synthetic member concern." };
    expect((await report(request({ ...input, memberId: reporter }))).status).toBe(404);
    for (const response of await Promise.all([report(request(input)), report(request(input))])) {
      expect(response.status).toBe(200);
    }
    expect(await sql`SELECT reported_member_id, reason FROM reports WHERE member_report AND reporter_id = ${reporter}`)
      .toEqual([{ reported_member_id: input.memberId, reason: input.details }]);
  });

});
