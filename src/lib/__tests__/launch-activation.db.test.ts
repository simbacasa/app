import { answerApplicationInformation, requestApplicationInformation } from "../application-followup";
import { reviewIdCheck } from "../id-check";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type Stripe from "stripe";
import { cleanup, createListing, createRequest, createUser, hasTestDatabase, testSql } from "@/test/db-fixtures";
import { JOINING_PURPOSE, recordJoiningPayment } from "../community-joining";
import { reconcileListingVisibility } from "../membership-visibility";

describe.skipIf(!hasTestDatabase)("launch activation and listing expiry", () => {
  const db = hasTestDatabase ? testSql() : null!;
  const approvedAt = new Date("2026-12-15T08:00:00Z");
  const user = "itest_joining";
  const member = "itest_paid_listing";
  const rejected = "itest_rejected_joining";
  beforeAll(async () => {
    await cleanup(db);
    for (const id of [user, member, rejected]) await createUser(db, id);
    for (const id of [user, rejected]) {
      await db`UPDATE users SET community_activation_required=true, account_email_required=true, account_email_verified_at=now(),
        community_entry_source='telegram', join_requested_at=${approvedAt}, community_approved_at=${approvedAt},
        member_status=${id === rejected ? "rejected" : "member"} WHERE id=${id}`;
      await db`INSERT INTO community_joining_payments (user_id,checkout_id,approval_at)
        VALUES (${id},${"cs_test_" + id},${approvedAt})`;
    }
  });
  afterAll(async () => { await cleanup(db); await db.end(); });

  function session(id: string, overrides: Record<string, unknown> = {}) {
    return {
      id: "cs_test_" + id, client_reference_id: id, payment_intent: "pi_" + id, livemode: false,
      metadata: { purpose: JOINING_PURPOSE, approval: approvedAt.toISOString() },
      mode: "payment", payment_status: "paid", currency: "eur", amount_total: 700, ...overrides,
    } as unknown as Stripe.Checkout.Session;
  }

  it("never activates on rejected, unmatched, underpaid or replayed events", async () => {
    expect(await recordJoiningPayment(session(rejected), approvedAt)).toBeNull();
    expect(await recordJoiningPayment(session(user, { id: "cs_test_other" }), approvedAt)).toBeNull();
    expect(await recordJoiningPayment(session(user, { amount_total: 699 }), approvedAt)).toBeNull();
    expect(await recordJoiningPayment(session(user, { payment_status: "unpaid" }), approvedAt)).toBeNull();
    expect(await recordJoiningPayment(session(user), approvedAt)).toBe(user);
    expect(await recordJoiningPayment(session(user), new Date(approvedAt.getTime() + 1000))).toBeNull();
    const [row] = await db`SELECT community_activated_at, (SELECT count(*)::int FROM publishing_memberships WHERE user_id=${user}) AS paid
      FROM users WHERE id=${user}`;
    expect(row.community_activated_at.getTime()).toBe(approvedAt.getTime());
    expect(row.paid).toBe(0);
  });

  it("returns an application to review after a reply and activates only a waived approval", async () => {
    const operator = "itest_followup_operator";
    await createUser(db, operator);
    for (const [id, waived] of [["itest_followup_waived", true], ["itest_followup_paid", false]] as const) {
      await createUser(db, id);
      await db`UPDATE users SET community_activation_required=true, account_email_required=true,
        account_email_verified_at=now(), member_status='pending', id_check_status='submitted',
        community_entry_source='telegram', join_requested_at=${approvedAt},
        community_launch_waived_at=${waived ? approvedAt : null} WHERE id=${id}`;
      expect(await requestApplicationInformation(id, "Could you tell us a little more?")).toBe(true);
      expect(await requestApplicationInformation(id, "Duplicate")).toBe(false);
      expect(await reviewIdCheck(id, "verified", operator, "pending")).toBe(false);
      const [row] = await db`SELECT application_followup_requested_at AS requested FROM users WHERE id=${id}`;
      expect(await answerApplicationInformation(operator, row.requested, "Someone else's reply")).toBe(false);
      expect(await answerApplicationInformation(id, row.requested, "Synthetic answer")).toBe(true);
      expect(await answerApplicationInformation(id, row.requested, "Duplicate")).toBe(false);
      expect(await reviewIdCheck(id, "verified", operator, "pending")).toBe(true);
      const [decision] = await db`SELECT id_check_status, community_approved_at, community_activated_at,
        onboarding_completed_at FROM users WHERE id=${id}`;
      expect(decision.id_check_status).toBe("verified");
      expect(decision.community_approved_at).toBeInstanceOf(Date);
      expect(Boolean(decision.community_activated_at)).toBe(waived);
      expect(Boolean(decision.onboarding_completed_at)).toBe(waived);
    }
  });

  it("hides only known paid posts after seven days and restores only expiry pauses", async () => {
    const now = new Date();
    const days = (offset: number) => new Date(now.getTime() + offset * 86_400_000);
    const post = await createListing(db, member, "published");
    const launch = await createListing(db, member, "published");
    const archived = await createListing(db, member, "archived");
    const search = await createRequest(db, member, "open");
    const protectedSearch = await createRequest(db, member, "open");
    await db`UPDATE listings SET launch_entitled=true, city='Hamburg' WHERE id=${launch}`;
    await db`UPDATE housing_requests SET launch_entitled=true WHERE id=${protectedSearch}`;
    await db`INSERT INTO listing_publication_entitlements (user_id, kind, post_id, source) VALUES (${member}, 'search', ${search}, 'paid')`;
    for (const id of [post, archived]) await db`INSERT INTO listing_publication_entitlements (user_id, kind, post_id, source)
      VALUES (${member}, 'offer', ${id}, 'paid')`;
    await db`INSERT INTO publishing_memberships (user_id,starts_at,ends_at,source) VALUES (${member},${days(-30)},${days(-6)},'payment')`;
    const deadline = days(1);
    const changed = [{ kind: "offer", id: post }, { kind: "search", id: search }];
    expect(await reconcileListingVisibility(new Date(deadline.getTime() - 1))).toEqual([]);
    expect(await reconcileListingVisibility(deadline)).toEqual(changed);
    const [closedSearch] = await db`SELECT status, paused_reason FROM housing_requests WHERE id=${search}`;
    expect(closedSearch).toMatchObject({ status: "paused", paused_reason: "membership_expiry" });
    const [protectedOffer] = await db`SELECT status FROM listings WHERE id=${launch}`;
    const [protectedRequest] = await db`SELECT status FROM housing_requests WHERE id=${protectedSearch}`;
    expect(protectedOffer.status).toBe("published");
    expect(protectedRequest.status).toBe("open");
    const [expired] = await db`SELECT status, paused_reason FROM listings WHERE id=${post}`;
    expect(expired).toMatchObject({ status: "paused", paused_reason: "membership_expiry" });
    await db`INSERT INTO publishing_memberships (user_id,starts_at,ends_at,source) VALUES (${member},${now},${days(30)},'payment')`;
    expect(await reconcileListingVisibility(days(2))).toEqual(changed);
    expect(await reconcileListingVisibility(days(2))).toEqual([]);
    const [untouched] = await db`SELECT status FROM listings WHERE id=${archived}`;
    expect(untouched.status).toBe("archived");
  });
});
