import { createHmac, randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, createUser, hasTestDatabase, testSql } from "@/test/db-fixtures";
import { POST as startDidit } from "@/app/api/id-check/didit-sandbox/start/route";
import { POST as diditWebhook } from "@/app/api/id-check/didit-sandbox/webhook/route";
import { POST as startStripe } from "@/app/api/id-check/stripe-sandbox/start/route";
import { getDb } from "@/db";
import { currentHostedIdentityAttempt, queueAgedSandboxEvidence } from "@/lib/identity-provider";
import { hostedIdentityStatus, reconcileHostedIdentity, refreshHostedIdentity } from "@/lib/identity-check-status";
import { requestSandboxManualReview } from "@/lib/identity-sandbox-routing";

const stripe = vi.hoisted(() => ({ create: vi.fn(), retrieve: vi.fn(), user: vi.fn() }));
vi.mock("stripe", async load => {
  const { default: SDK } = await load<typeof import("stripe")>();
  return { default: class extends SDK {
    constructor(...args: ConstructorParameters<typeof SDK>) {
      super(...args);
      this.identity.verificationSessions.create = stripe.create;
      this.identity.verificationSessions.retrieve = stripe.retrieve;
    }
  } };
});
vi.mock("@/lib/session", async load => ({ ...await load<typeof import("@/lib/session")>(), currentUser: stripe.user }));

const base = "http://localhost:45532";
const application = randomUUID();
const workflow = randomUUID();
const scope = randomUUID();
const secret = "synthetic-recovery-secret";

const form = (fields: Record<string, string> = { automatedMatching: "yes" }) =>
  new Request(base, { method: "POST", headers: { origin: base }, body: new URLSearchParams(fields) });

function diditMessage(sessionId: string, status: string) {
  const body = JSON.stringify({ environment: "sandbox", application_id: application, workflow_id: workflow,
    webhook_type: "status.updated", session_id: sessionId, status, event_id: randomUUID() });
  return new Request(base, { method: "POST", body, headers: {
    "x-signature": createHmac("sha256", secret).update(body).digest("hex"), "x-timestamp": String(Math.floor(Date.now() / 1000)),
  } });
}

describe.skipIf(!hasTestDatabase)("interrupted identity checks", () => {
  const sql = hasTestDatabase ? testSql() : null!;
  // What each simulated Didit session says when asked. A missing entry means Didit doesn't answer.
  const didit = new Map<string, string>();
  const diditKeys = new Map<string, string>();
  let person = "";

  const attempt = async () => (await currentHostedIdentityAttempt(person))!;
  const saved = async () => {
    const { status, failureReason } = await attempt();
    return { status, failureReason };
  };
  const expire = async () => sql`UPDATE identity_provider_attempts SET created_at=now()-interval '3 days', expires_at=now()-interval '1 minute'
    WHERE user_id=${person} AND superseded_at IS NULL`;
  const identity = async () => (await sql`SELECT id_check_status, member_status, account_email, house_rules_accepted_at IS NOT NULL AS rules,
    application_profile FROM users WHERE id=${person}`)[0];

  async function beginDidit() {
    const response = await startDidit(form());
    return { url: response.headers.get("location")!, session: (await attempt()).sessionRef };
  }

  beforeAll(async () => {
    await cleanup(sql);
    for (const [name, value] of Object.entries({
      APP_ENV: "staging", VERCEL_ENV: "preview", VERCEL_TARGET_ENV: "", BETTER_AUTH_URL: base,
      DIDIT_SANDBOX_API_KEY: "sk_test_synthetic", DIDIT_SANDBOX_WEBHOOK_SECRET: secret, DIDIT_SANDBOX_WORKFLOW_ID: workflow,
      DIDIT_SANDBOX_APPLICATION_ID: application, DIDIT_SANDBOX_USER_IDS: "*",
      STRIPE_IDENTITY_SANDBOX_KEY: "rk_test_synthetic", STRIPE_IDENTITY_SANDBOX_WEBHOOK_SECRET: "whsec_synthetic",
      STRIPE_IDENTITY_SANDBOX_REFERENCE_SECRET: "synthetic-reference-secret-over-32-characters", STRIPE_IDENTITY_SANDBOX_SCOPE: scope,
      STRIPE_IDENTITY_SANDBOX_USER_IDS: "*", STRIPE_IDENTITY_SANDBOX_ENABLED: "true",
    })) vi.stubEnv(name, value);
    vi.stubGlobal("fetch", async (input: string, init?: RequestInit) => {
      if (init?.method === "POST") {
        const key = new Headers(init.headers).get("Idempotency-Key")!;
        const id = diditKeys.get(key) ?? randomUUID();
        if (!diditKeys.has(key)) { diditKeys.set(key, id); didit.set(id, "Not Started"); }
        return Response.json({ session_id: id, url: `https://verify.didit.me/session/${id}`, expires_at: new Date(Date.now() + 3_600_000).toISOString() });
      }
      const id = /session\/([0-9a-f-]+)\/decision\/$/.exec(input)?.[1];
      const status = id && didit.get(id);
      return status ? Response.json({ session_id: id, session_kind: "user", status }) : new Response(null, { status: 503 });
    });
    const sessions = new Map<string, Record<string, unknown>>();
    let sequence = 0;
    stripe.create.mockImplementation(async params => {
      const id = `vs_Recovery${++sequence}`;
      sessions.set(id, { id, livemode: false, status: "requires_input", type: "document", options: params.options, metadata: params.metadata,
        created: Math.floor(Date.now() / 1000), url: `https://verify.stripe.com/synthetic-${id}` });
      return sessions.get(id);
    });
    stripe.retrieve.mockImplementation(async id => sessions.get(id));
  });
  afterAll(async () => {
    await sql`DELETE FROM deletion_cleanup WHERE kind IN ('stripe_identity_sandbox', 'didit_sandbox')`;
    await cleanup(sql);
    await sql.end();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });
  const another = async () => {
    person = `itest_recovery_${randomUUID().slice(0, 8)}`;
    await createUser(sql, person, { idCheckStatus: "none" });
    await sql`UPDATE users SET member_status='pending', community_activation_required=true, community_entry_source='invitation',
      account_email=${person + "@test.invalid"}, account_email_verified_at=now(), application_profile='{"motivation":"kept"}' WHERE id=${person}`;
    stripe.user.mockImplementation(() => getDb().query.users.findFirst({ where: (user, { eq }) => eq(user.id, person) }));
  };
  beforeEach(another);

  it("tells someone who left Didit midway to continue, in the same check", async () => {
    const first = await beginDidit();
    didit.set(first.session, "In Progress");
    expect(await refreshHostedIdentity(await attempt())).toMatchObject({ status: "pending", waitingFor: "applicant" });
    expect((await beginDidit()).url).toBe(first.url);
    // Looking at the page doesn't pile up history.
    expect(await sql`SELECT 1 FROM identity_provider_events e JOIN identity_provider_attempts a ON a.id=e.attempt_id WHERE a.user_id=${person}`).toHaveLength(0);
  });

  it("starts over after Didit closed the check, keeping the application", async () => {
    const before = await identity();
    const first = await beginDidit();
    didit.set(first.session, "Abandoned");
    await refreshHostedIdentity(await attempt());
    expect(await saved()).toEqual({ status: "expired", failureReason: null });
    const second = await beginDidit();
    expect(second.session).not.toBe(first.session);
    expect(await identity()).toEqual(before);
    // The old check can't overwrite the new one.
    didit.set(first.session, "Approved");
    expect((await diditWebhook(diditMessage(first.session, "Approved"))).status).toBe(204);
    expect(await saved()).toEqual({ status: "pending", failureReason: null });
    expect((await identity()).id_check_status).toBe("none");
  });

  it("recovers a pass whose message never arrived, also after our hour is up", async () => {
    const { session } = await beginDidit();
    await expire();
    didit.set(session, "Approved");
    expect(await refreshHostedIdentity(await attempt())).toEqual({ status: "verified" });
    expect(await saved()).toEqual({ status: "verified", failureReason: null });
    // The team still approves the account.
    expect(await identity()).toMatchObject({ id_check_status: "verified", member_status: "pending" });
  });

  it("leaves everything as it was when the provider doesn't answer", async () => {
    const { session } = await beginDidit();
    didit.delete(session);
    expect(await refreshHostedIdentity(await attempt())).toBeNull();
    expect(await saved()).toEqual({ status: "pending", failureReason: null });
    // A signed message still counts by itself.
    expect((await diditWebhook(diditMessage(session, "Approved"))).status).toBe(204);
    expect((await identity()).id_check_status).toBe("verified");
  });

  it("waits for Didit's reviewer and accepts the later approval", async () => {
    const { session } = await beginDidit();
    didit.set(session, "In Review");
    expect((await diditWebhook(diditMessage(session, "In Review"))).status).toBe(204);
    expect(await saved()).toEqual({ status: "inconclusive", failureReason: "human-review" });
    expect((await startDidit(form())).headers.get("location")).toBe(base + "/verify");
    await expire();
    didit.set(session, "Approved");
    expect((await diditWebhook(diditMessage(session, "Approved"))).status).toBe(204);
    expect((await identity()).id_check_status).toBe("verified");
  });

  it("lets the person redo a step the reviewer asked for", async () => {
    const first = await beginDidit();
    didit.set(first.session, "In Review");
    await refreshHostedIdentity(await attempt());
    didit.set(first.session, "Resubmitted");
    expect((await diditWebhook(diditMessage(first.session, "Resubmitted"))).status).toBe(204);
    expect(await saved()).toEqual({ status: "pending", failureReason: null });
    expect((await beginDidit()).url).toBe(first.url);
  });

  it("follows Didit's current answer when its messages arrive out of order", async () => {
    const { session } = await beginDidit();
    didit.set(session, "Declined");
    expect((await diditWebhook(diditMessage(session, "Declined"))).status).toBe(204);
    // An approval that was later withdrawn, delivered late.
    expect((await diditWebhook(diditMessage(session, "Approved"))).status).toBe(204);
    expect(await saved()).toEqual({ status: "inconclusive", failureReason: null });
    expect((await identity()).id_check_status).toBe("none");
  });

  it("doesn't lose a signed pass when Didit's own status lags behind", async () => {
    const { session } = await beginDidit();
    didit.set(session, "In Progress");
    expect((await diditWebhook(diditMessage(session, "Approved"))).status).toBe(204);
    expect((await identity()).id_check_status).toBe("verified");
  });

  it("lets someone under review at Didit move to Stripe, and starts over once Didit's documents are deleted", async () => {
    const { session } = await beginDidit();
    didit.set(session, "In Review");
    await refreshHostedIdentity(await attempt());
    await sql`UPDATE identity_provider_attempts SET created_at=now()-interval '7 days' WHERE user_id=${person}`;
    await queueAgedSandboxEvidence();
    expect((await beginDidit()).session).not.toBe(session);

    didit.set((await attempt()).sessionRef, "In Review");
    await refreshHostedIdentity(await attempt());
    const moved = await startStripe(form({ automatedMatching: "yes", switch: "yes" }));
    expect(moved.headers.get("location")).toMatch(/^https:\/\/verify\.stripe\.com\//);
    expect((await attempt()).provider).toBe("stripe-sandbox");
  });

  it("does the same for Stripe: continue midway, start over at once after expiry, count a late pass", async () => {
    const start = async () => (await startStripe(form({ automatedMatching: "yes", switch: "yes" }))).headers.get("location");
    const url = await start();
    expect(await refreshHostedIdentity(await attempt())).toMatchObject({ status: "pending", waitingFor: "applicant" });
    expect(await hostedIdentityStatus(await attempt())).toBe("In Progress");
    expect(await start()).toBe(url);

    const session = await stripe.retrieve((await attempt()).sessionRef);
    session.status = "processing";
    expect(await refreshHostedIdentity(await attempt())).toMatchObject({ status: "pending", waitingFor: "provider" });
    session.status = "requires_input";

    await expire();
    const again = await start();
    expect(again).toMatch(/^https:\/\/verify\.stripe\.com\//);
    expect(again).not.toBe(url);
    expect(await sql`SELECT 1 FROM deletion_cleanup WHERE kind='stripe_identity_sandbox' AND ref=${`${scope}:${session.id}`}`).toHaveLength(1);

    await expire();
    (await stripe.retrieve((await attempt()).sessionRef)).status = "verified";
    // The daily job asks before the documents are due for deletion.
    await reconcileHostedIdentity();
    expect(await identity()).toMatchObject({ id_check_status: "verified", member_status: "pending" });
  });

  it("counts a pass from someone who declined at Stripe and changed their mind, unless they asked for a manual check", async () => {
    const start = async () => (await startStripe(form({ automatedMatching: "yes", switch: "yes" }))).headers.get("location");
    const decline = async () => {
      await start();
      const session = await stripe.retrieve((await attempt()).sessionRef);
      session.last_error = { code: "consent_declined", reason: "synthetic" };
      await refreshHostedIdentity(await attempt());
      expect(await saved()).toEqual({ status: "inconclusive", failureReason: "consent-declined" });
      expect(await start()).toBe(base + "/verify");
      return session;
    };
    const session = await decline();
    Object.assign(session, { status: "processing", last_error: null });
    expect(await refreshHostedIdentity(await attempt())).toMatchObject({ status: "pending", waitingFor: "provider" });
    expect(await saved()).toEqual({ status: "pending", failureReason: null });
    session.status = "verified";
    await refreshHostedIdentity(await attempt());
    expect(await identity()).toMatchObject({ id_check_status: "verified", member_status: "pending" });

    // The daily job finds it when they never come back to the page.
    await another();
    const late = await decline();
    await expire();
    Object.assign(late, { status: "verified", last_error: null });
    await reconcileHostedIdentity();
    expect((await identity()).id_check_status).toBe("verified");

    await another();
    const manual = await decline();
    expect(await requestSandboxManualReview(person)).toBe(true);
    Object.assign(manual, { status: "verified", last_error: null });
    await refreshHostedIdentity(await attempt());
    await reconcileHostedIdentity();
    expect((await identity()).id_check_status).toBe("none");
  });
});
