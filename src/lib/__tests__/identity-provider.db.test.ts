import { afterAll, beforeAll, expect, it, describe } from "vitest";
import { createHmac, randomUUID } from "node:crypto";
import { authenticateDiditIdentityEvent } from "../didit-identity-event";
import { approveCheckedApplication } from "../id-check";
import { requestApplicationInformation, answerApplicationInformation } from "../application-followup";
import { currentIdentityProviderStatus, recordIdentityProviderEvent, registerIdentityAttempt, settleVerifiedIdentity } from "../identity-provider";
import { cleanup, createUser, hasTestDatabase, testSql } from "@/test/db-fixtures";

describe.skipIf(!hasTestDatabase)("synthetic identity provider lifecycle", () => {
  const db = hasTestDatabase ? testSql() : null!;
  const user = "itest_external_identity";
  beforeAll(async () => { await cleanup(db); await createUser(db, user, { idCheckStatus: "none" }); });
  afterAll(async () => { await cleanup(db); await db.end(); });

  it("authenticates, deduplicates, allows retry and leaves account approval to the team", async () => {
    const now = new Date();
    const until = new Date(now.getTime() + 60_000);
    const original = { provider: "didit", sessionRef: randomUUID() };
    const retry = { provider: "didit", sessionRef: randomUUID() };
    const originalId = await registerIdentityAttempt(user, original, until, now);
    expect(originalId).toBeTruthy();
    expect(await registerIdentityAttempt(user, original, until, now)).toBe(originalId);
    expect(await registerIdentityAttempt(user, retry, until, now)).toBeNull();

    const event = {
      webhook_type: "status.updated", event_id: randomUUID(), session_id: original.sessionRef, status: "In Review",
      decision: { document_number: "synthetic field to discard" },
    };
    const body = Buffer.from(JSON.stringify(event));
    const key = "test-only-signing-key";
    const headers = new Headers({
      "x-signature": createHmac("sha256", key).update(body).digest("hex"),
      "x-timestamp": String(Math.floor(now.getTime() / 1000)),
    });
    expect(authenticateDiditIdentityEvent(Buffer.concat([body, Buffer.from(" ")]), headers, key, now)).toBeNull();
    expect(authenticateDiditIdentityEvent(body, headers, key, new Date(now.getTime() + 301_000))).toBeNull();
    const result = authenticateDiditIdentityEvent(body, headers, key, now);
    expect(result).toEqual({ ...original, eventRef: event.event_id, status: "inconclusive", failureReason: "human-review" });
    if (!result) throw new Error("Missing signed synthetic event");
    expect(await Promise.all([recordIdentityProviderEvent(result), recordIdentityProviderEvent(result)]))
      .toEqual(expect.arrayContaining(["applied", "duplicate"]));
    expect(await currentIdentityProviderStatus(user)).toBe("inconclusive");
    expect(await registerIdentityAttempt(user, retry, until, now)).toBeTruthy();
    expect(await recordIdentityProviderEvent({ ...original, status: "verified", eventRef: randomUUID() })).toBe("recorded");
    expect(await currentIdentityProviderStatus(user)).toBe("pending");
    expect(await recordIdentityProviderEvent({ ...retry, status: "verified", eventRef: randomUUID() })).toBe("applied");
    expect(await currentIdentityProviderStatus(user)).toBe("verified");
    const [person] = await db`select id_check_status, community_approved_at, community_activated_at from users where id=${user}`;
    expect(person).toEqual({ id_check_status: "verified", community_approved_at: null, community_activated_at: null });
    await db`delete from users where id=${user}`;
    expect(await recordIdentityProviderEvent({ ...retry, status: "verified", eventRef: randomUUID() })).toBe("unknown");
    expect(await currentIdentityProviderStatus(user)).toBeNull();
  });

  it("lets the team approve an applicant only after the check passes", async () => {
    const applicant = "itest_identity_applicant";
    const admin = "itest_identity_admin";
    await createUser(db, admin);
    await createUser(db, applicant, { idCheckStatus: "none" });
    await db`UPDATE users SET member_status='pending', community_activation_required=true, community_entry_source='telegram',
      onboarding_completed_at=null WHERE id=${applicant}`;
    const session = { provider: "didit", sessionRef: randomUUID() };
    await registerIdentityAttempt(applicant, session, new Date(Date.now() + 60_000));
    expect(await approveCheckedApplication(applicant, admin)).toBe(false);

    expect(await recordIdentityProviderEvent({ ...session, status: "verified", eventRef: randomUUID() })).toBe("applied");
    const read = async () => (await db`SELECT member_status, id_check_status, id_verification_method, join_requested_at IS NOT NULL AS submitted,
      community_approved_at IS NOT NULL AS approved, community_activated_at, reviewed_by_id FROM users WHERE id=${applicant}`)[0];
    expect(await read()).toEqual({ member_status: "pending", id_check_status: "verified", id_verification_method: "didit",
      submitted: true, approved: false, community_activated_at: null, reviewed_by_id: null });

    expect(await requestApplicationInformation(applicant, "Who invited you?")).toBe(true);
    expect(await approveCheckedApplication(applicant, admin)).toBe(false);
    const [asked] = await db`SELECT application_followup_requested_at AS at FROM users WHERE id=${applicant}`;
    expect(await answerApplicationInformation(applicant, asked.at, "A friend")).toBe(true);

    expect(await approveCheckedApplication(applicant, admin)).toBe(true);
    expect(await approveCheckedApplication(applicant, admin)).toBe(false);
    expect(await read()).toMatchObject({ member_status: "member", approved: true, community_activated_at: null, reviewed_by_id: admin });
  });

  it("settles a check that passed before passes counted", async () => {
    const early = "itest_identity_early_pass";
    await createUser(db, early, { idCheckStatus: "none" });
    await db`UPDATE users SET member_status='pending', community_entry_source='telegram' WHERE id=${early}`;
    const session = { provider: "didit", sessionRef: randomUUID() };
    await registerIdentityAttempt(early, session, new Date(Date.now() + 60_000));
    expect(await settleVerifiedIdentity(early)).toBe(false);
    await db`UPDATE identity_provider_attempts SET status='verified', resolved_at=now() WHERE user_id=${early}`;
    expect(await settleVerifiedIdentity(early)).toBe(true);
    expect(await settleVerifiedIdentity(early)).toBe(false);
    const [person] = await db`SELECT member_status, id_check_status FROM users WHERE id=${early}`;
    expect(person).toEqual({ member_status: "pending", id_check_status: "verified" });
  });
});
