import { answerApplicationInformation, requestApplicationInformation } from "../application-followup";
import { requestAccountEmail, verifyAccountEmail } from "../account-email";
import { reviewIdCheck } from "../id-check";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type Stripe from "stripe";
import { cleanup, createListing, createRequest, createUser, hasTestDatabase, testSql } from "@/test/db-fixtures";
import { activateWaivedCommunityAccount, beginJoiningCheckout, JOINING_CENTS, JOINING_PURPOSE, recordJoiningPayment } from "../community-joining";
import * as stripeMembership from "../stripe-membership";
import { reconcileListingVisibility } from "../membership-visibility";

describe.skipIf(!hasTestDatabase)("launch activation and listing expiry", () => {
  const db = hasTestDatabase ? testSql() : null!;
  const approvedAt = new Date("2026-12-15T08:00:00Z");
  const user = "itest_joining";
  const member = "itest_paid_listing";
  const legacy = "itest_legacy_joining";
  const rejected = "itest_rejected_joining";
  beforeAll(async () => {
    await cleanup(db);
    for (const id of [user, member, rejected, legacy]) await createUser(db, id);
    for (const id of [user, rejected, legacy]) {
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
      metadata: { purpose: JOINING_PURPOSE, approval: approvedAt.toISOString(), joiningAmount: String(JOINING_CENTS) },
      mode: "payment", payment_status: "paid", currency: "eur", amount_total: JOINING_CENTS, ...overrides,
    } as unknown as Stripe.Checkout.Session;
  }

  it("never activates on rejected, unmatched, underpaid or replayed events", async () => {
    expect(await recordJoiningPayment(session(rejected), approvedAt)).toBeNull();
    expect(await recordJoiningPayment(session(user, { id: "cs_test_other" }), approvedAt)).toBeNull();
    expect(await recordJoiningPayment(session(user, { amount_total: JOINING_CENTS - 1 }), approvedAt)).toBeNull();
    expect(await recordJoiningPayment(session(user, { amount_total: 700 }), approvedAt)).toBeNull();
    expect(await recordJoiningPayment(session(user, { payment_status: "unpaid" }), approvedAt)).toBeNull();
    expect(await recordJoiningPayment(session(user), approvedAt)).toBe(user);
    expect(await recordJoiningPayment(session(user), new Date(approvedAt.getTime() + 1000))).toBeNull();
    const [row] = await db`SELECT community_activated_at, (SELECT count(*)::int FROM publishing_memberships WHERE user_id=${user}) AS paid
      FROM users WHERE id=${user}`;
    expect(row.community_activated_at.getTime()).toBe(approvedAt.getTime());
    expect(row.paid).toBe(0);
  });

  it("still reconciles an already recorded €7 sandbox checkout", async () => {
    const payment = session(legacy, {
      amount_total: 700,
      metadata: { purpose: JOINING_PURPOSE, approval: approvedAt.toISOString(), joiningAmount: "700" },
    });
    expect(await recordJoiningPayment(payment, approvedAt)).toBe(legacy);
    expect(await recordJoiningPayment(payment, approvedAt)).toBeNull();
  });

  it("expires an open €7 session before creating its €5 replacement", async () => {
    const id = "itest_checkout_joining";
    await createUser(db, id);
    await db`UPDATE users SET community_activation_required=true, account_email_verified_at=now(),
      community_entry_source='telegram', join_requested_at=${approvedAt}, community_approved_at=${approvedAt}
      WHERE id=${id}`;
    await db`INSERT INTO community_joining_payments (user_id,checkout_id,approval_at)
      VALUES (${id},'cs_test_previous_joining',${approvedAt})`;
    const create = vi.fn().mockResolvedValue({
      id: "cs_test_new_joining", url: "https://checkout.stripe.test/new",
    });
    const expire = vi.fn().mockResolvedValue({});
    const stripe = vi.spyOn(stripeMembership, "stripe").mockReturnValue({
      prices: { retrieve: vi.fn().mockResolvedValue({
        id: "price_test_joining", active: true, livemode: false, type: "one_time",
        currency: "eur", unit_amount: 500, tax_behavior: "inclusive",
      }) },
      checkout: { sessions: {
        retrieve: vi.fn().mockResolvedValue({
          id: "cs_test_previous_joining", status: "open", amount_total: 700,
          url: "https://checkout.stripe.test/previous",
        }),
        create,
        expire,
      } },
    } as unknown as Stripe);
    vi.stubEnv("APP_ENV", "test");
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("COMMUNITY_JOINING_TEST", "1");
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_synthetic");
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_synthetic");
    vi.stubEnv("STRIPE_COMMUNITY_JOINING_PRICE", "price_test_joining");
    try {
      expect(await beginJoiningCheckout(id, "en")).toBe("https://checkout.stripe.test/new");
      expect(expire).toHaveBeenCalledWith("cs_test_previous_joining");
      expect(expire.mock.invocationCallOrder[0]).toBeLessThan(create.mock.invocationCallOrder[0]);
      expect(create).toHaveBeenCalledWith(expect.objectContaining({
        line_items: [{ price: "price_test_joining", quantity: 1 }],
        metadata: expect.objectContaining({ joiningAmount: "500" }),
      }), expect.anything());
      const [attempt] = await db`SELECT checkout_id FROM community_joining_payments WHERE user_id=${id}`;
      expect(attempt.checkout_id).toBe("cs_test_new_joining");
    } finally {
      stripe.mockRestore();
      vi.unstubAllEnvs();
    }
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

  it("preserves a missing waiver through either approval order and requires payment at the cutoff", async () => {
    vi.stubEnv("MEMBERSHIP_FREE_JOINING", "true");
    vi.stubEnv("MEMBERSHIP_LAUNCH_START", "2026-10-25");
    vi.stubEnv("MEMBERSHIP_LAUNCH_END", "2026-12-06");
    vi.stubEnv("MEMBERSHIP_LAUNCH_TIMEZONE", "Europe/Berlin");
    const before = new Date("2026-12-05T22:59:59Z");
    const cutoff = new Date("2026-12-05T23:00:00Z");
    const operator = "itest_waiver_operator";
    await createUser(db, operator);
    try {
      for (const [id, beforeCutoff, emailFirst] of [
        ["itest_waiver_email_first", true, true],
        ["itest_waiver_approval_first", true, false],
        ["itest_waiver_cutoff", false, false],
      ] as const) {
        const submittedAt = beforeCutoff ? before : cutoff;
        await createUser(db, id);
        await db`UPDATE users SET member_status='pending', id_check_status='submitted',
          community_activation_required=true, account_email_required=true, community_entry_source='telegram',
          join_requested_at=${submittedAt}, onboarding_completed_at=NULL,
          onboarding_profile_at=${submittedAt}, house_rules_accepted_at=${submittedAt} WHERE id=${id}`;
        const challenge = await requestAccountEmail(id, `${id}@example.com`);
        if (challenge.status !== "send") throw new Error("Missing synthetic email challenge");
        if (emailFirst) expect(await verifyAccountEmail(challenge.token)).toBe(true);
        const [beforeApproval] = await db`SELECT community_activated_at FROM users WHERE id=${id}`;
        expect(beforeApproval.community_activated_at).toBeNull();
        expect(await reviewIdCheck(id, "verified", operator, "pending")).toBe(true);
        if (!emailFirst) {
          const [beforeEmail] = await db`SELECT community_activated_at FROM users WHERE id=${id}`;
          expect(beforeEmail.community_activated_at).toBeNull();
          expect(await verifyAccountEmail(challenge.token)).toBe(true);
        }
        const [result] = await db`SELECT community_activated_at, community_launch_waived_at, onboarding_completed_at
          FROM users WHERE id=${id}`;
        expect(result.community_launch_waived_at).toEqual(beforeCutoff ? before : null);
        expect(Boolean(result.community_activated_at)).toBe(beforeCutoff);
        expect(Boolean(result.onboarding_completed_at)).toBe(beforeCutoff);
      }

      const stale = "itest_waiver_stale";
      await createUser(db, stale);
      await db`UPDATE users SET community_activation_required=true, account_email_verified_at=now(),
        community_entry_source='telegram', join_requested_at=${before}, community_approved_at=${approvedAt}
        WHERE id=${stale}`;
      const recovered = await Promise.all([activateWaivedCommunityAccount(stale), activateWaivedCommunityAccount(stale)]);
      expect(recovered.sort()).toEqual([false, true]);
    } finally {
      vi.unstubAllEnvs();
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
