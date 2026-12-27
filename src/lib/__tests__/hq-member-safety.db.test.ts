import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, createListing, createRequest, createUser, hasTestDatabase, testSql } from "@/test/db-fixtures";
import { deleteAccount } from "../account-deletion";
import { changeMemberInvitationAccess, changeMemberSuspension } from "../hq-member-management";
import { changeRetainedSafetyFlag, expireHqSafetyFlags, matchHqSafetyFlags, removeMemberSafetyFlag, saveMemberSafetyFlag } from "../hq-member-safety";
import { safetyMatchingKey } from "../hq-safety-policy";
import { moderatePost } from "../post-moderation";
import type Stripe from "stripe";
import * as stripeMembership from "../stripe-membership";
import { todayInBerlin } from "../dates";

describe.skipIf(!hasTestDatabase)("HQ member safety", () => {
  const db = hasTestDatabase ? testSql() : null!;
  const actor = "itest_safety_owner";
  const member = "itest_safety_member";
  const context = "Synthetic incident record.";
  const fixtureMailbox = "previous-safety@example.com";

  beforeEach(async () => {
    await cleanup(db);
    await db`delete from hq_member_safety_flags where actor_id=${actor}`;
    await createUser(db, actor, { isAdmin: true });
    vi.stubEnv("HQ_SAFETY_MATCHING_ENABLED", "true");
    vi.stubEnv("HQ_SAFETY_MATCHING_KEY", "a".repeat(64));
  });
  afterAll(async () => {
    await db`delete from hq_member_safety_flags where actor_id=${actor}`;
    await cleanup(db);
    await db.end();
    vi.unstubAllEnvs();
  });

  it("keeps production matching closed without explicit policy approval", () => {
    const env = {
      APP_ENV: "production", HQ_SAFETY_MATCHING_ENABLED: "true",
      HQ_SAFETY_MATCHING_KEY: "a".repeat(64),
    };
    expect(safetyMatchingKey(env)).toBeNull();
    expect(safetyMatchingKey({ ...env, HQ_SAFETY_POLICY_APPROVED: "true" })).toHaveLength(32);
    expect(safetyMatchingKey({ ...env, VERCEL_ENV: "preview" })).toBeNull();
  });

  it("pursues only exact verified identifiers and leaves the application pending", async () => {
    await createUser(db, member, { telegramId: 90001, handle: "@previous" });
    await db`update users set account_email=${fixtureMailbox}, account_email_verified_at=now() where id=${member}`;
    await saveMemberSafetyFlag(member, actor, { reason: "house_rules", context });
    await deleteAccount(member, { actor, retention: { reason: "fraud", context } });
    const [flag] = await db`select * from hq_member_safety_flags where actor_id=${actor}`;
    expect(flag.member_id).toBeNull();
    expect(flag.telegram_digest).toMatch(/^[a-f0-9]{64}$/);
    expect(JSON.stringify(flag)).not.toContain(fixtureMailbox);
    expect(flag.expires_at <= new Date(new Date(flag.created_at).setUTCMonth(flag.created_at.getUTCMonth() + 12))).toBe(true);
    const telegram = "itest_safety_telegram";
    const email = "itest_safety_email";
    const weak = "itest_safety_weak";
    await createUser(db, telegram, { telegramId: 90001, handle: "@changed" });
    await createUser(db, email, { telegramId: 90002 });
    await createUser(db, weak, { telegramId: 90003, handle: "@previous" });
    await db`update users set join_requested_at=now(), member_status='pending', name='Test itest_safety_member'
      where id in ${db([telegram, email, weak])}`;
    await db`update users set account_email=${fixtureMailbox}, account_email_verified_at=now() where id=${email}`;
    await db`update users set email=${fixtureMailbox}, email_verified=false where id=${weak}`;
    expect(await matchHqSafetyFlags([telegram, email, weak])).toEqual(expect.arrayContaining([
      expect.objectContaining({ applicantId: telegram, telegram: true, email: false }),
      expect.objectContaining({ applicantId: email, telegram: false, email: true }),
    ]));
    expect(await matchHqSafetyFlags([weak])).toEqual([]);
    const [applicant] = await db`select member_status from users where id=${telegram}`;
    expect(applicant.member_status).toBe("pending");
    await changeRetainedSafetyFlag(flag.id, actor, { reason: "house_rules", context: "Corrected synthetic record." });
    const [corrected] = await db`select expires_at from hq_member_safety_flags where id=${flag.id}`;
    expect(corrected.expires_at <= flag.expires_at).toBe(true);
    await changeRetainedSafetyFlag(flag.id, actor);
    expect(await matchHqSafetyFlags([telegram, email])).toEqual([]);
  });

  it("purges expired flags and excludes them even before the daily cleanup", async () => {
    await createUser(db, member, { telegramId: 90001 });
    await deleteAccount(member, { actor, retention: { reason: "serious_safety", context } });
    const next = "itest_safety_reapply";
    await createUser(db, next, { telegramId: 90001 });
    await db`update users set join_requested_at=now() where id=${next}`;
    expect(await matchHqSafetyFlags([next])).toHaveLength(1);
    await db`update hq_member_safety_flags set created_at=now()-interval '25 months',
      expires_at=now()-interval '1 month' where actor_id=${actor}`;
    expect(await matchHqSafetyFlags([next])).toEqual([]);
    expect(await expireHqSafetyFlags()).toBe(1);
    expect(await db`select id from hq_member_safety_flags where actor_id=${actor}`).toEqual([]);
  });

  it("does not retain an ordinary deletion and protects HQ staff even from owners", async () => {
    await createUser(db, member, { telegramId: 90001 });
    await saveMemberSafetyFlag(member, actor, { reason: "verification", context });
    await removeMemberSafetyFlag(member, actor);
    await saveMemberSafetyFlag(member, actor, { reason: "house_rules", context });
    await expect(deleteAccount(actor, { actor: "other_owner", reason: "Synthetic request" }))
      .rejects.toMatchObject({ status: 403 });
    await expect(deleteAccount(member, { actor, retention: { reason: "verification", context } })).rejects.toThrow();
    await expect(deleteAccount(member, { actor, reason: "Synthetic ordinary deletion" })).resolves.toMatchObject({ deleted: true });
    expect(await db`select id from hq_member_safety_flags where actor_id=${actor}`).toEqual([]);
  });

  it("closes sandbox billing before deletion and rolls back retention when Stripe fails", async () => {
    await createUser(db, member, { telegramId: 90001 });
    await db`insert into membership_billing (user_id,subscription_id,status,email,locale,consent_version,consent_at,contribution_cents)
      values (${member},'sub_synthetic_safety','active',${fixtureMailbox},'en','test',now(),3000)`;
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_synthetic");
    const cancel = vi.fn().mockRejectedValueOnce(new Error("Synthetic provider failure")).mockResolvedValueOnce({});
    const stripe = vi.spyOn(stripeMembership, "stripe").mockReturnValue({ subscriptions: {
      retrieve: vi.fn().mockResolvedValue({ id: "sub_synthetic_safety", status: "active" }), cancel,
    } } as unknown as Stripe);
    try {
      const request = { actor, retention: { reason: "fraud" as const, context } };
      await expect(deleteAccount(member, request)).rejects.toThrow("hasn’t been removed");
      expect(await db`select id from users where id=${member}`).toHaveLength(1);
      expect(await db`select id from hq_member_safety_flags where actor_id=${actor}`).toEqual([]);
      await expect(deleteAccount(member, request)).resolves.toMatchObject({ deleted: true });
      expect(cancel).toHaveBeenLastCalledWith("sub_synthetic_safety", { invoice_now: false, prorate: false });
      expect(await db`select id from hq_member_safety_flags where actor_id=${actor}`).toHaveLength(1);
    } finally {
      stripe.mockRestore();
    }
  });

  it("restores only eligible suspension-hidden posts and keeps independent moderation", async () => {
    await createUser(db, member);
    const offer = await createListing(db, member, "published");
    const independent = await createListing(db, member, "published");
    const expired = await createListing(db, member, "published");
    const search = await createRequest(db, member, "open");
    await db`update listings set launch_entitled=true, city='Hamburg' where id=${expired}`;
    await db`update listings set launch_entitled=true where id in ${db([offer, independent])}`;
    await db`update housing_requests set launch_entitled=true where id=${search}`;
    await changeMemberInvitationAccess(member, actor, true, context);
    expect((await db`select invitations_disabled from users where id=${member}`)[0].invitations_disabled).toBe(true);
    await changeMemberSuspension(member, actor, true, null);
    expect(await db`select actor_id, reason, created_at from hq_audit where target=${member} and action='member-suspended'
      order by id desc limit 1`).toEqual([{ actor_id: actor, reason: null, created_at: expect.any(Date) }]);
    expect((await db`select status from housing_requests where id=${search}`)[0].status).toBe("hidden");
    await moderatePost({ kind: "offer", id: independent, action: "hide", actorId: actor, reason: context });
    await db`update availability_blocks set start_day=${todayInBerlin() - 3}, end_day=${todayInBerlin() - 1} where listing_id=${expired}`;
    const { posts: restored } = await changeMemberSuspension(member, actor, false, context);
    expect(restored).toEqual([{ kind: "offer", id: offer }, { kind: "search", id: search }]);
    expect(await db`select id,status from listings where id in ${db([offer, independent, expired])} order by id`).toEqual([
      { id: offer, status: "published" }, { id: independent, status: "hidden" }, { id: expired, status: "hidden" },
    ]);
    expect((await db`select invitations_disabled from users where id=${member}`)[0].invitations_disabled).toBe(true);
  });
});
