import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createUser, cleanup, hasTestDatabase, testSql } from "@/test/db-fixtures";
import { costLimits } from "../cost-limits";
import { todayInBerlin, toDayNumber } from "../dates";
import { dailyIdentityLimits, identityLimitsReached } from "../identity-check-limits";
import { startHostedIdentityAttempt } from "../identity-provider";
import { identitySandboxChoices, switchToStripe } from "../identity-sandbox-routing";

const didit = "didit-sandbox";
const stripe = "stripe-sandbox";
const scopes = { [didit]: randomUUID(), [stripe]: randomUUID() };
const people = ["one", "two", "three"].map(name => `itest_identity_limits_${name}_${randomUUID().slice(0, 8)}`);

it("allows more checks in launch week only", () => {
  const { from, to } = costLimits.launchWeek;
  expect(dailyIdentityLimits(toDayNumber(from) - 1)).toMatchObject({ total: 100, stripe: 30 });
  expect(dailyIdentityLimits(toDayNumber(from))).toMatchObject({ total: 300, stripe: 50 });
  expect(dailyIdentityLimits(toDayNumber(to))).toMatchObject({ total: 300, stripe: 50 });
  expect(dailyIdentityLimits(toDayNumber(to) + 1)).toMatchObject({ total: 100, stripe: 30 });
});

describe.skipIf(!hasTestDatabase)("limits on automatic ID checks", () => {
  const sql = hasTestDatabase ? testSql() : null!;
  const create = vi.fn(async (_key: string, reuse?: string) => ({
    sessionRef: reuse ?? randomUUID(), hosted: new URL("https://provider.example/check"), expiresAt: new Date(Date.now() + 60_000) }));
  const begin = (id: string, provider: typeof didit | typeof stripe) => startHostedIdentityAttempt(id, provider, scopes[provider], create,
    provider === stripe ? (tx, current) => switchToStripe(tx, id, current) : undefined);
  const close = (id: string, reason = "retryable") => sql`UPDATE identity_provider_attempts SET status = 'inconclusive', failure_reason = ${reason}
    WHERE user_id = ${id} AND superseded_at IS NULL`;
  const today = todayInBerlin();
  const setCount = (name: string, count: number, day = today) => sql`INSERT INTO support_rate_limits (key, count, expires_at)
    VALUES (${`day:${day}:${name}`}, ${count}, now() + interval '1 day') ON CONFLICT (key) DO UPDATE SET count = ${count}`;
  const counted = async (name: string) => (await sql`SELECT count FROM support_rate_limits WHERE key = ${`day:${today}:${name}`}`)[0]?.count ?? 0;
  const limits = dailyIdentityLimits();

  beforeAll(async () => {
    await cleanup(sql);
    for (const id of people) await createUser(sql, id, { idCheckStatus: "none" });
    await sql`UPDATE users SET member_status = 'pending', community_activation_required = true,
      community_entry_source = 'invitation', join_requested_at = now() WHERE id IN ${sql(people)}`;
    for (const [name, value] of Object.entries({ APP_ENV: "staging", VERCEL_ENV: "preview", VERCEL_TARGET_ENV: "",
      DIDIT_SANDBOX_API_KEY: "sk_test_synthetic", DIDIT_SANDBOX_WEBHOOK_SECRET: "synthetic", DIDIT_SANDBOX_APPLICATION_ID: scopes[didit],
      DIDIT_SANDBOX_WORKFLOW_ID: randomUUID(), DIDIT_SANDBOX_USER_IDS: "*", STRIPE_IDENTITY_SANDBOX_ENABLED: "true", STRIPE_IDENTITY_SANDBOX_KEY: "rk_test_synthetic",
      STRIPE_IDENTITY_SANDBOX_WEBHOOK_SECRET: "whsec_synthetic", STRIPE_IDENTITY_SANDBOX_SCOPE: scopes[stripe],
      STRIPE_IDENTITY_SANDBOX_REFERENCE_SECRET: "synthetic-reference-secret-of-32-characters", STRIPE_IDENTITY_SANDBOX_USER_IDS: "*" })) vi.stubEnv(name, value);
  });
  beforeEach(async () => {
    await sql`DELETE FROM support_rate_limits WHERE key LIKE 'day:%'`;
    create.mockClear();
  });
  afterAll(async () => {
    await sql`DELETE FROM support_rate_limits WHERE key LIKE 'day:%'`;
    await sql`DELETE FROM deletion_cleanup WHERE kind IN ('stripe_identity_sandbox', 'didit_sandbox')`;
    await cleanup(sql);
    await sql.end();
    vi.unstubAllEnvs();
  });

  it("counts Didit, Stripe and tries at Stripe together, and stops after three", async () => {
    const [id] = people;
    expect(await begin(id, didit)).toBeTruthy();
    // Going back to the open check isn't another one.
    await sql`UPDATE identity_provider_attempts SET session_ref = 'reused' WHERE user_id = ${id}`;
    create.mockResolvedValueOnce({ sessionRef: "reused", hosted: new URL("https://provider.example/check"), expiresAt: new Date(Date.now() + 60_000) });
    expect(await begin(id, didit)).toBeTruthy();
    expect(await counted("identity-checks")).toBe(1);
    await close(id);
    expect(await begin(id, stripe)).toBeTruthy();
    await close(id);
    expect(await identitySandboxChoices(id)).toMatchObject({ stripe: true, limit: null });
    expect(await begin(id, stripe)).toBeTruthy();
    expect(await counted("identity-checks")).toBe(3);
    expect(await counted("identity-checks-stripe")).toBe(2);
    await close(id);
    create.mockClear();
    expect(await begin(id, stripe)).toBeNull();
    expect(create).not.toHaveBeenCalled();
    expect(await identitySandboxChoices(id)).toMatchObject({ didit: false, stripe: false, canSwitch: false, limit: "person" });
  });

  it("closes only Stripe when its part of the day is used, and leaves the open Didit check alone", async () => {
    const [, id] = people;
    await setCount("identity-checks-stripe", limits.stripe);
    expect(await identitySandboxChoices(id)).toMatchObject({ didit: true, canSwitch: false, limit: null });
    expect(await begin(id, didit)).toBeTruthy();
    expect(await begin(id, stripe)).toBeNull();
    expect(await sql`SELECT provider, status, evidence_cleanup_queued_at FROM identity_provider_attempts WHERE user_id = ${id}`)
      .toEqual([{ provider: didit, status: "pending", evidence_cleanup_queued_at: null }]);
    expect(await identityLimitsReached()).toEqual([{ provider: "stripe", day: today, limit: limits.stripe, today: true }]);

    // Even with the whole day used up, someone halfway can carry on.
    await setCount("identity-checks", limits.total);
    expect(await identitySandboxChoices(id)).toMatchObject({ didit: true, limit: null });
  });

  it("offers our own check when the day is used up and tells HQ for a week", async () => {
    const [, , id] = people;
    await setCount("identity-checks", limits.total - 1);
    expect(await identityLimitsReached()).toEqual([]);
    await setCount("identity-checks", limits.total);
    expect(await begin(id, didit)).toBeNull();
    expect(await begin(id, stripe)).toBeNull();
    expect(create).not.toHaveBeenCalled();
    expect(await identitySandboxChoices(id)).toMatchObject({ didit: false, canSwitch: false, limit: "day" });
    expect(await identityLimitsReached()).toEqual([{ provider: "all", day: today, limit: limits.total, today: true }]);

    await sql`DELETE FROM support_rate_limits WHERE key LIKE 'day:%'`;
    const earlier = today - 3;
    const then = dailyIdentityLimits(earlier).total;
    await setCount("identity-checks", then, earlier);
    expect(await identityLimitsReached()).toEqual([{ provider: "all", day: earlier, limit: then, today: false }]);
    expect(await begin(id, didit)).toBeTruthy();
  });
});
