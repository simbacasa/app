import { randomUUID } from "node:crypto";
import Stripe from "stripe";
import { afterAll, beforeAll, expect, it, describe, vi } from "vitest";
import { createUser, cleanup, hasTestDatabase, testSql } from "@/test/db-fixtures";
import { POST as startDidit } from "@/app/api/id-check/didit-sandbox/start/route";
import { POST as start } from "@/app/api/id-check/stripe-sandbox/start/route";
import { POST as webhook } from "@/app/api/id-check/stripe-sandbox/webhook/route";
import { POST as withdraw } from "@/app/api/id-check/stripe-sandbox/withdraw/route";
import { POST as manualReview } from "@/app/api/id-check/manual-review/route";
import { getDb } from "@/db";
import { authoriseStripeFallback, identitySandboxChoices } from "@/lib/identity-sandbox-routing";
import { identityProviderSwitches } from "@/lib/identity-sandbox-overview";
import { finishHostedEvidenceCleanup, recordIdentityProviderEvent, startHostedIdentityAttempt } from "@/lib/identity-provider";
import { processDeletionCleanup } from "@/lib/account-deletion";
import { reconcileHostedIdentity } from "@/lib/identity-check-status";
import { manualIdentityRequests } from "@/lib/identity-sandbox-overview";
import { stripeIdentitySandboxConfig } from "@/lib/stripe-identity-sandbox";

const controls = vi.hoisted(() => ({ create: vi.fn(), retrieve: vi.fn(), redact: vi.fn(), user: vi.fn() }));
vi.mock("stripe", async load => {
  const { default: SDK } = await load<typeof import("stripe")>();
  return { default: class extends SDK {
    constructor(...args: ConstructorParameters<typeof SDK>) {
      super(...args);
      this.identity.verificationSessions.create = controls.create;
      this.identity.verificationSessions.retrieve = controls.retrieve;
      this.identity.verificationSessions.redact = controls.redact;
    }
  } };
});
vi.mock("@/lib/session", async load => ({ ...await load<typeof import("@/lib/session")>(), currentUser: controls.user }));

const stripeScope = randomUUID();
const diditScope = randomUUID();
const workflow = randomUUID();
const secret = "whsec_synthetic_identity_signing";
const base = "http://localhost:45531";
const main = "itest_stripe_identity_main";
const fallback = "itest_stripe_identity_fallback";
const optedOut = "itest_stripe_identity_opt_out";
const verified = "itest_stripe_identity_verified";
const failed = "itest_stripe_identity_failed";
const expired = "itest_stripe_identity_expired";
const refused = "itest_stripe_identity_refused";
const ambiguous = "itest_stripe_identity_ambiguous";
// HQ audit entries can't be deleted, so these two are new people on every run.
const switcher = `itest_stripe_identity_switcher_${randomUUID().slice(0, 8)}`;
const firstTime = `itest_stripe_identity_first_time_${randomUUID().slice(0, 8)}`;

function post(fields: Record<string, string> = {}, origin = base) {
  return new Request(base, { method: "POST", headers: { origin }, body: new URLSearchParams(fields) });
}

function signed(id: string, type = "requires_input", eventId = "evt_" + randomUUID(), live = false) {
  const body = JSON.stringify({ id: eventId, type: `identity.verification_session.${type}`, livemode: live,
    data: { object: { id, object: "identity.verification_session", metadata: { simba_attempt: "synthetic" },
      verified_outputs: { first_name: "must-not-be-persisted" } } } });
  const signature = new Stripe("rk_test_synthetic").webhooks.generateTestHeaderString({ payload: body, secret });
  return new Request(base, { method: "POST", body, headers: { "stripe-signature": signature } });
}

function state(id: string, opaque: string, values: Partial<Stripe.Identity.VerificationSession> = {}) {
  return { id, object: "identity.verification_session", livemode: false, status: "requires_input", type: "document",
    options: { document: { require_matching_selfie: true } }, metadata: { simba_attempt: opaque }, created: Math.floor(Date.now() / 1000),
    url: `https://verify.stripe.com/synthetic-${id}`, ...values } satisfies Partial<Stripe.Identity.VerificationSession>;
}

describe.skipIf(!hasTestDatabase)("Stripe Identity sandbox integration", () => {
  const sql = hasTestDatabase ? testSql() : null!;
  const sessions = new Map<string, ReturnType<typeof state>>();
  const userIds = [main, fallback, optedOut, verified, failed, expired, refused, ambiguous, switcher, firstTime];

  async function selectUser(id: string) {
    controls.user.mockResolvedValue(await getDb().query.users.findFirst({ where: (u, { eq }) => eq(u.id, id) }));
  }

  beforeAll(async () => {
    await cleanup(sql);
    for (const id of userIds) await createUser(sql, id, { idCheckStatus: id === verified ? "verified" : "none" });
    await sql`UPDATE users SET member_status = 'pending', community_activation_required = true,
      community_entry_source = 'invitation', join_requested_at = now() WHERE id IN ${sql(userIds.filter(id => id !== verified))}`;
    vi.stubEnv("APP_ENV", "staging");
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("VERCEL_TARGET_ENV", "");
    vi.stubEnv("BETTER_AUTH_URL", base);
    vi.stubEnv("STRIPE_IDENTITY_SANDBOX_ENABLED", "true");
    vi.stubEnv("STRIPE_IDENTITY_SANDBOX_STANDALONE", "true");
    vi.stubEnv("STRIPE_IDENTITY_SANDBOX_KEY", "rk_test_synthetic");
    vi.stubEnv("STRIPE_IDENTITY_SANDBOX_WEBHOOK_SECRET", secret);
    vi.stubEnv("STRIPE_IDENTITY_SANDBOX_REFERENCE_SECRET", "synthetic-reference-secret-over-32-characters");
    vi.stubEnv("STRIPE_IDENTITY_SANDBOX_SCOPE", stripeScope);
    vi.stubEnv("STRIPE_IDENTITY_SANDBOX_USER_IDS", userIds.join(","));
    vi.stubEnv("DIDIT_SANDBOX_API_KEY", "");
    let sequence = 0;
    controls.create.mockImplementation(async (params, options) => {
      expect(params.type).toBe("document");
      expect(params.options).toEqual({ document: { require_matching_selfie: true } });
      expect(params.metadata).toEqual({ simba_attempt: expect.stringMatching(/^[0-9a-f]{64}$/) });
      expect(params.return_url).toBe(base + "/verify?stripeReturn=1");
      expect(options.idempotencyKey).toBe("simbacasa-identity-" + params.metadata.simba_attempt);
      const item = state(`vs_Synthetic${++sequence}`, params.metadata.simba_attempt);
      sessions.set(item.id, item);
      return item;
    });
    controls.retrieve.mockImplementation(async id => sessions.get(id));
    controls.redact.mockImplementation(async id => {
      const session = sessions.get(id)!;
      const updated = { ...session, redaction: { status: "processing" as const } };
      sessions.set(id, updated);
      return updated;
    });
  });
  afterAll(async () => {
    await sql`DELETE FROM deletion_cleanup WHERE kind IN ('stripe_identity_sandbox', 'didit_sandbox')`;
    await cleanup(sql);
    await sql.end();
    vi.unstubAllEnvs();
  });

  it("uses test-mode only, rejects unsigned callbacks and supports refusal without requesting documents", async () => {
    await selectUser(optedOut);
    vi.stubEnv("VERCEL_TARGET_ENV", "production");
    expect(stripeIdentitySandboxConfig()).toBeNull();
    expect((await start(post({ automatedMatching: "yes" }))).status).toBe(404);
    vi.stubEnv("VERCEL_TARGET_ENV", "");
    vi.stubEnv("STRIPE_IDENTITY_SANDBOX_KEY", "rk_live_synthetic");
    expect(stripeIdentitySandboxConfig()).toBeNull();
    vi.stubEnv("STRIPE_IDENTITY_SANDBOX_KEY", "rk_test_synthetic");
    expect((await start(post({}, "https://unrelated.example"))).status).toBe(403);
    expect((await start(post({ lang: "de" }))).headers.get("location")).toBe(base + "/verify?lang=de");
    expect((await webhook(signed("vs_Synthetic99", "verified", "evt_live", true))).status).toBe(401);
    expect((await webhook(new Request(base, { method: "POST", body: "{}",
      headers: { "stripe-signature": "invalid" } }))).status).toBe(401);
    expect((await manualReview(post({ lang: "de" }))).status).toBe(303);
    expect(await sql`SELECT manual_requested_at FROM identity_sandbox_requests WHERE user_id = ${optedOut}`)
      .toEqual([expect.objectContaining({ manual_requested_at: expect.any(Date) })]);
    expect(controls.create).not.toHaveBeenCalled();
    await selectUser(verified);
    expect((await start(post({ automatedMatching: "yes" }))).headers.get("location")).toBe(base + "/verify");
    expect(controls.create).not.toHaveBeenCalled();
  });

  it("reuses a retryable session, normalises current outcomes and ignores duplicate and stale events", async () => {
    await selectUser(main);
    const first = await start(post({ automatedMatching: "yes", lang: "de" }));
    expect(first.headers.get("location")).toBe("https://verify.stripe.com/synthetic-vs_Synthetic1");
    expect(first.headers.get("set-cookie")).toContain("simbacasa-identity-lang=de");
    const id = "vs_Synthetic1";
    const original = sessions.get(id)!;
    sessions.set(id, { ...original, last_error: { code: "document_expired", reason: "raw Stripe explanation" } });
    const retryEvent = "evt_requires_input";
    expect((await webhook(signed(id, "requires_input", retryEvent))).status).toBe(204);
    expect((await webhook(signed(id, "requires_input", retryEvent))).status).toBe(204);
    expect(await sql`SELECT status,failure_reason FROM identity_provider_attempts WHERE user_id = ${main}`)
      .toEqual([{ status: "inconclusive", failure_reason: "retryable" }]);
    expect((await start(post({ automatedMatching: "yes" }))).headers.get("location")).toBe(first.headers.get("location"));
    expect(controls.create).toHaveBeenCalledTimes(1);
    sessions.set(id, { ...original, status: "verified" });
    // Stripe delivery says "requires input", but the authenticated current state has already advanced.
    expect((await webhook(signed(id))).status).toBe(204);
    expect(await sql`SELECT status,failure_reason FROM identity_provider_attempts WHERE user_id = ${main}`)
      .toEqual([{ status: "verified", failure_reason: null }]);
    const [events] = await sql`SELECT count(*)::int count FROM identity_provider_events WHERE event_ref = ${retryEvent}`;
    expect(events.count).toBe(1);
    const [user] = await sql`SELECT id_check_status,member_status,community_activated_at FROM users WHERE id = ${main}`;
    expect(user).toMatchObject({ id_check_status: "verified", member_status: "pending", community_activated_at: null });
    await recordIdentityProviderEvent({ provider: "stripe-sandbox", applicationId: stripeScope, sessionRef: id, eventRef: "evt_old",
      status: "inconclusive", failureReason: "human-review", observedAt: new Date(0) });
    expect(await sql`SELECT status FROM identity_provider_attempts WHERE user_id = ${main}`).toEqual([{ status: "verified" }]);
  });

  it("waits for completed redaction and retains no provider reference afterwards", async () => {
    await selectUser(main);
    expect((await withdraw(post())).status).toBe(303);
    const [queued] = await sql`SELECT provider_requested_at,done_at FROM deletion_cleanup WHERE kind='stripe_identity_sandbox' AND ref LIKE '%vs_Synthetic1'`;
    expect(queued.provider_requested_at).toBeInstanceOf(Date);
    expect(queued.done_at).toBeNull();
    await processDeletionCleanup();
    expect(controls.redact).toHaveBeenCalledTimes(1);
    sessions.set("vs_Synthetic1", { ...sessions.get("vs_Synthetic1")!, redaction: { status: "redacted" } });
    expect((await webhook(signed("vs_Synthetic1", "redacted"))).status).toBe(204);
    const [completed] = await sql`SELECT session_ref,evidence_cleanup_completed_at FROM identity_provider_attempts WHERE user_id = ${main}`;
    expect(completed.evidence_cleanup_completed_at).toBeInstanceOf(Date);
    expect(completed.session_ref).toMatch(/^redacted-/);
  });

  it("lets HQ authorise an alternative without waiting for Didit to confirm the deletion", async () => {
    vi.stubEnv("DIDIT_SANDBOX_API_KEY", "sk_test_synthetic");
    vi.stubEnv("DIDIT_SANDBOX_WEBHOOK_SECRET", "synthetic");
    vi.stubEnv("DIDIT_SANDBOX_APPLICATION_ID", diditScope);
    vi.stubEnv("DIDIT_SANDBOX_WORKFLOW_ID", workflow);
    vi.stubEnv("DIDIT_SANDBOX_USER_IDS", fallback);
    await selectUser(fallback);
    expect((await start(post({ automatedMatching: "yes" }))).headers.get("location")).toBe(base + "/verify");
    const ref = randomUUID();
    await startHostedIdentityAttempt(fallback, "didit-sandbox", diditScope, async () => ({
      hosted: new URL("https://verify.didit.me/session/synthetic"), sessionRef: ref, expiresAt: new Date(Date.now() + 60_000),
    }));
    expect((await start(post({ automatedMatching: "yes" }))).headers.get("location")).toBe(base + "/verify");
    expect(await authoriseStripeFallback(fallback, "itest_hq", "unsupported-document")).toBe(true);
    expect((await start(post({ automatedMatching: "yes" }))).headers.get("location")).toMatch(/^https:\/\/verify\.stripe\.com\//);
    await finishHostedEvidenceCleanup("didit_sandbox", `${diditScope}:${ref}`);
    await recordIdentityProviderEvent({ provider: "didit-sandbox", applicationId: diditScope, sessionRef: ref,
      eventRef: "late-didit-approval", status: "verified" });
    expect(await sql`SELECT provider,status FROM identity_provider_attempts WHERE user_id = ${fallback} AND superseded_at IS NULL`)
      .toEqual([{ provider: "stripe-sandbox", status: "pending" }]);
    vi.stubEnv("DIDIT_SANDBOX_API_KEY", "");
  });

  it("lets people try again after a mismatch and reconciles missing callbacks, cancellation and expired sessions", async () => {
    await selectUser(failed);
    const first = await start(post({ automatedMatching: "yes" }));
    const failedId = first.headers.get("location")!.split("synthetic-")[1];
    sessions.set(failedId, { ...sessions.get(failedId)!, last_error: { code: "selfie_face_mismatch", reason: "private details" } });
    await reconcileHostedIdentity();
    expect(await sql`SELECT status,failure_reason FROM identity_provider_attempts WHERE user_id = ${failed}`)
      .toEqual([{ status: "inconclusive", failure_reason: "retryable" }]);
    // A check saved as waiting for a review, before mismatches could be retried, opens up again too.
    await sql`UPDATE identity_provider_attempts SET failure_reason = 'human-review' WHERE user_id = ${failed}`;
    await reconcileHostedIdentity();
    expect((await start(post({ automatedMatching: "yes" }))).headers.get("location")).toBe(first.headers.get("location"));

    await selectUser(expired);
    controls.create.mockRejectedValueOnce(new Error("synthetic provider timeout"));
    expect((await start(post({ automatedMatching: "yes" }))).headers.get("location")).toContain("sandbox=unavailable");
    const created = await start(post({ automatedMatching: "yes" }));
    const id = created.headers.get("location")!.split("synthetic-")[1];
    sessions.set(id, { ...sessions.get(id)!, status: "canceled" });
    expect((await webhook(signed(id, "canceled"))).status).toBe(204);
    expect(await sql`SELECT status,failure_reason FROM identity_provider_attempts WHERE user_id = ${expired}`)
      .toEqual([{ status: "expired", failure_reason: "cancelled" }]);
    const renewed = await start(post({ automatedMatching: "yes" }));
    expect(renewed.headers.get("location")).toMatch(/^https:\/\/verify.stripe.com\//);
    expect(renewed.headers.get("location")).not.toBe(created.headers.get("location"));
  });
  it("counts a pass we hear about after expiry and records provider consent refusal without restarting", async () => {
    await selectUser(expired);
    const [active] = await sql`SELECT id,session_ref FROM identity_provider_attempts WHERE user_id = ${expired} AND superseded_at IS NULL`;
    await sql`UPDATE identity_provider_attempts SET created_at=now() - interval '3 days', expires_at=now() - interval '1 second'
      WHERE id = ${active.id}`;
    const session = sessions.get(active.session_ref)!;
    sessions.set(active.session_ref, { ...session, status: "verified" });
    expect((await webhook(signed(active.session_ref, "verified"))).status).toBe(204);
    expect(await sql`SELECT status FROM identity_provider_attempts WHERE id = ${active.id}`).toEqual([{ status: "verified" }]);
    expect(await sql`SELECT id_check_status,member_status FROM users WHERE id = ${expired}`)
      .toEqual([{ id_check_status: "verified", member_status: "pending" }]);
    expect((await start(post({ automatedMatching: "yes" }))).headers.get("location")).toBe(base + "/verify");

    await selectUser(fallback);
    const [other] = await sql`SELECT session_ref FROM identity_provider_attempts WHERE user_id = ${fallback} AND superseded_at IS NULL`;
    sessions.set(other.session_ref, { ...sessions.get(other.session_ref)!, last_error: { code: "consent_declined", reason: "private details" } });
    expect((await webhook(signed(other.session_ref))).status).toBe(204);
    expect(await sql`SELECT status,failure_reason FROM identity_provider_attempts WHERE session_ref = ${other.session_ref}`)
      .toEqual([{ status: "inconclusive", failure_reason: "consent-declined" }]);
    expect((await start(post({ automatedMatching: "yes" }))).headers.get("location")).toBe(base + "/verify");
    expect((await manualReview(post())).status).toBe(303);
    expect((await manualIdentityRequests()).map(person => person.id)).toContain(fallback);
    for (const status of ["submitted", "verified"]) {
      await sql`UPDATE users SET id_check_status = ${status} WHERE id = ${fallback}`;
      expect((await manualIdentityRequests()).map(person => person.id)).not.toContain(fallback);
    }
    await sql`UPDATE users SET id_check_status = 'none' WHERE id = ${fallback}`;
  });

  it("offers Stripe after an explicit first Didit refusal, but keeps ambiguous timeouts with Didit", async () => {
    vi.stubEnv("DIDIT_SANDBOX_API_KEY", "sk_test_synthetic");
    vi.stubEnv("DIDIT_SANDBOX_USER_IDS", `${refused},${ambiguous}`);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(new Response(null, { status: 429 }))
      .mockRejectedValueOnce(new Error("synthetic transport timeout")));
    try {
      await selectUser(refused);
      expect((await startDidit(post({ automatedMatching: "yes" }))).headers.get("location")).toContain("sandbox=unavailable");
      expect((await start(post({ automatedMatching: "yes" }))).headers.get("location")).toMatch(/^https:\/\/verify.stripe.com\//);
      await selectUser(ambiguous);
      expect((await startDidit(post({ automatedMatching: "yes" }))).headers.get("location")).toContain("sandbox=unavailable");
      expect((await start(post({ automatedMatching: "yes" }))).headers.get("location")).toBe(base + "/verify");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("lets a person with a Didit problem switch to Stripe at once and shows HQ who did", async () => {
    vi.stubEnv("DIDIT_SANDBOX_API_KEY", "sk_test_synthetic");
    vi.stubEnv("DIDIT_SANDBOX_USER_IDS", "*");
    const switching = { automatedMatching: "yes", switch: "yes" };
    const current = (id: string) => sql`SELECT provider,status FROM identity_provider_attempts WHERE user_id = ${id} AND superseded_at IS NULL`;
    const audited = async (id: string) => (await sql`SELECT 1 FROM hq_audit WHERE action = 'identity-provider-switched' AND target = ${id}`).length;
    try {
      await selectUser(switcher);
      const ref = randomUUID();
      await startHostedIdentityAttempt(switcher, "didit-sandbox", diditScope, async () => ({
        hosted: new URL("https://verify.didit.me/session/synthetic"), sessionRef: ref, expiresAt: new Date(Date.now() + 60_000),
      }));
      expect((await identitySandboxChoices(switcher)).canSwitch).toBe(true);
      expect((await start(post({ switch: "yes" }))).headers.get("location")).toBe(base + "/verify");

      // Stripe is down too: the Didit check stays exactly as it was.
      controls.create.mockRejectedValueOnce(new Error("synthetic provider timeout"));
      expect((await start(post(switching))).headers.get("location")).toContain("sandbox=unavailable");
      expect(await current(switcher)).toEqual([{ provider: "didit-sandbox", status: "pending" }]);
      expect(await audited(switcher)).toBe(0);
      expect(await identitySandboxChoices(switcher)).toMatchObject({ didit: true, canSwitch: true });

      const moved = await start(post(switching));
      expect(moved.headers.get("location")).toMatch(/^https:\/\/verify\.stripe\.com\//);
      expect(await current(switcher)).toEqual([{ provider: "stripe-sandbox", status: "pending" }]);
      expect(await sql`SELECT done_at FROM deletion_cleanup WHERE kind = 'didit_sandbox' AND ref = ${`${diditScope}:${ref}`}`)
        .toEqual([{ done_at: null }]);
      expect(await audited(switcher)).toBe(1);
      // Coming back and continuing reopens the same Stripe check and isn't a second switch.
      expect((await start(post(switching))).headers.get("location")).toBe(moved.headers.get("location"));
      expect(await audited(switcher)).toBe(1);
      expect(await identityProviderSwitches()).toContainEqual(expect.objectContaining({ id: switcher, at: expect.any(Date), passed: false }));

      const id = moved.headers.get("location")!.split("synthetic-")[1];
      sessions.set(id, { ...sessions.get(id)!, status: "verified" });
      expect((await webhook(signed(id, "verified"))).status).toBe(204);
      expect(await sql`SELECT id_check_status,id_verification_method,member_status FROM users WHERE id = ${switcher}`)
        .toEqual([{ id_check_status: "verified", id_verification_method: "stripe", member_status: "pending" }]);
      expect(await identityProviderSwitches()).toContainEqual(expect.objectContaining({ id: switcher, passed: true }));

      // Also before ever starting Didit.
      await selectUser(firstTime);
      expect((await start(post({ automatedMatching: "yes" }))).headers.get("location")).toBe(base + "/verify");
      expect((await start(post(switching))).headers.get("location")).toMatch(/^https:\/\/verify\.stripe\.com\//);
      expect(await audited(firstTime)).toBe(1);
    } finally {
      vi.stubEnv("DIDIT_SANDBOX_API_KEY", "");
    }
  });
});
