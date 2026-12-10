/**
 * Recording a Stripe payment as a year of membership, against the real
 * database. Stripe itself isn't called: the sessions are built by hand.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type Stripe from "stripe";
import { cleanup, createUser, hasTestDatabase, testSql } from "@/test/db-fixtures";
import { recordPayment } from "@/lib/stripe-membership";
import { hasActiveMembership } from "@/lib/publishing-rights";
import { getDb } from "@/db";

const session = (id: string, userId: string, extra: Partial<Stripe.Checkout.Session> = {}) => ({
  id, client_reference_id: userId, mode: "payment", payment_status: "paid", amount_total: 2500, currency: "eur", ...extra,
}) as Stripe.Checkout.Session;
const YEAR = 365 * 86_400_000;

describe.skipIf(!hasTestDatabase)("Stripe membership payments (database)", () => {
  const sql = testSql();
  beforeAll(async () => { await cleanup(sql); await createUser(sql, "itest_payer"); await createUser(sql, "itest_unpaid"); });
  afterAll(async () => { await cleanup(sql); await sql.end(); });

  it("a paid session gives a year, once", async () => {
    const now = new Date("2027-02-01T10:00:00Z");
    const ends = await recordPayment(session("cs_test_itest_1", "itest_payer"), now);
    expect(ends?.getTime()).toBe(now.getTime() + YEAR);
    // The webhook and the return page both record it: still one row.
    expect((await recordPayment(session("cs_test_itest_1", "itest_payer"), now))?.getTime()).toBe(ends?.getTime());
    const rows = await sql`SELECT source, amount_cents, currency FROM publishing_memberships WHERE user_id = 'itest_payer'`;
    expect(rows).toEqual([{ source: "payment", amount_cents: 2500, currency: "eur" }]);
    expect(await hasActiveMembership(getDb(), "itest_payer", now)).toBe(true);
  });

  it("paying again before the year ends adds a year after it", async () => {
    const now = new Date("2027-12-01T10:00:00Z");
    const ends = await recordPayment(session("cs_test_itest_2", "itest_payer", { amount_total: 5000 }), now);
    expect(ends?.getTime()).toBe(new Date("2027-02-01T10:00:00Z").getTime() + 2 * YEAR);
  });

  it("an unpaid session gives nothing", async () => {
    expect(await recordPayment(session("cs_test_itest_3", "itest_unpaid", { payment_status: "unpaid" }))).toBeNull();
    const rows = await sql`SELECT 1 FROM publishing_memberships WHERE user_id = 'itest_unpaid'`;
    expect(rows).toHaveLength(0);
  });
});
