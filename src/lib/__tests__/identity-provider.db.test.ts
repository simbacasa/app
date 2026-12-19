import { afterAll, beforeAll, expect, it, describe } from "vitest";
import { createHmac, randomUUID } from "node:crypto";
import { authenticateDiditIdentityEvent } from "../didit-identity-event";
import { currentIdentityProviderStatus, recordIdentityProviderEvent, registerIdentityAttempt } from "../identity-provider";
import { cleanup, createUser, hasTestDatabase, testSql } from "@/test/db-fixtures";

describe.skipIf(!hasTestDatabase)("synthetic identity provider lifecycle", () => {
  const db = hasTestDatabase ? testSql() : null!;
  const user = "itest_external_identity";
  beforeAll(async () => { await cleanup(db); await createUser(db, user, { idCheckStatus: "none" }); });
  afterAll(async () => { await cleanup(db); await db.end(); });

  it("authenticates, deduplicates, allows retry and leaves admission untouched", async () => {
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
    expect(result).toEqual({ ...original, eventRef: event.event_id, status: "inconclusive" });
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
    expect(person).toEqual({ id_check_status: "none", community_approved_at: null, community_activated_at: null });
    await db`delete from users where id=${user}`;
    expect(await recordIdentityProviderEvent({ ...retry, status: "verified", eventRef: randomUUID() })).toBe("unknown");
    expect(await currentIdentityProviderStatus(user)).toBeNull();
  });
});
