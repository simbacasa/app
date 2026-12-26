import { createHmac, randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, createUser, hasTestDatabase, testSql } from "@/test/db-fixtures";

const tester = "itest_didit_sandbox";
const existingMember = "itest_didit_already_verified";
const workflow = "92c1f490-776b-48c6-a525-3abd5d9bb8f8";
const applicationId = "9ee7fea9-28c4-4d33-8149-94b28238bfa8";
const signingSecret = "synthetic-webhook-secret";
const base = "http://localhost";
let signedIn = tester;

vi.mock("../session", async original => {
  const session = await original<typeof import("../session")>();
  return {
    ...session,
    currentUser: async () => {
      const { getDb } = await import("@/db");
      return getDb().query.users.findFirst({ where: (user, { eq }) => eq(user.id, signedIn) });
    },
  };
});

function post(route: string, origin = base, lang = "de", consent = true) {
  return new Request(base + route, {
    method: "POST", headers: { origin }, body: new URLSearchParams({ lang, ...(consent ? { automatedMatching: "yes" } : {}) }),
  });
}

function signedEvent(sessionId: string, status: string, { environment = "sandbox", eventId = randomUUID() } = {}) {
  const body = JSON.stringify({
    environment, application_id: applicationId, workflow_id: workflow, webhook_type: "status.updated",
    session_id: sessionId, status, event_id: eventId,
    decision: { document_number: "synthetic field deliberately discarded" },
  });
  return new Request(base + "/api/id-check/didit-sandbox/webhook", {
    method: "POST", body, headers: {
      "x-signature": createHmac("sha256", signingSecret).update(body).digest("hex"),
      "x-timestamp": String(Math.floor(Date.now() / 1000)),
    },
  });
}

describe.skipIf(!hasTestDatabase)("Didit sandbox routes with simulated provider responses", () => {
  const db = hasTestDatabase ? testSql() : null!;
  beforeAll(async () => { await cleanup(db); });
  afterAll(async () => { await cleanup(db); await db.end(); });

  it("scopes hosted start, retry, signed results, HQ decisions and deletion to synthetic sandbox accounts", async () => {
    await createUser(db, tester, { idCheckStatus: "none" });
    await createUser(db, existingMember);
    vi.stubEnv("APP_ENV", "staging");
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("BETTER_AUTH_URL", base);
    vi.stubEnv("DIDIT_SANDBOX_API_KEY", "sk_test_synthetic");
    vi.stubEnv("DIDIT_SANDBOX_WEBHOOK_SECRET", signingSecret);
    vi.stubEnv("DIDIT_SANDBOX_WORKFLOW_ID", workflow);
    vi.stubEnv("DIDIT_SANDBOX_APPLICATION_ID", applicationId);
    vi.stubEnv("DIDIT_SANDBOX_USER_IDS", `${tester},${existingMember}`);
    const starts: string[] = [];
    const providerSessions = new Map<string, { id: string; callback: string }>();
    const deletes: string[] = [];
    const hostedExpiry = new Date(Date.now() + 55 * 60_000);
    let failDeletion = true;
    vi.stubGlobal("fetch", async (input: string, init?: RequestInit) => {
      expect(init?.headers).toMatchObject({ "x-api-key": "sk_test_synthetic" });
      if (init?.method === "POST") {
        expect(input).toBe("https://verification.didit.me/v3/session/");
        const payload = JSON.parse(String(init.body));
        expect(payload).toEqual({ workflow_id: workflow, vendor_data: expect.stringMatching(/^[0-9a-f]{64}$/),
          callback: expect.stringMatching(/^http:\/\/localhost\/verify(?:\?lang=de)?$/), session_expiration_time: 3600 });
        const key = new Headers(init.headers).get("Idempotency-Key");
        expect(key).toBe(payload.vendor_data);
        if (!key) throw new Error("Missing session retry key");
        const previous = providerSessions.get(key);
        if (previous && previous.callback !== payload.callback) return Response.json({ code: "idempotency_key_reused" }, { status: 409 });
        let sessionId = previous?.id;
        if (!sessionId) {
          sessionId = randomUUID();
          providerSessions.set(key, { id: sessionId, callback: payload.callback });
          starts.push(sessionId);
        }
        return Response.json({ session_id: sessionId, url: `https://verify.didit.me/de/session/${sessionId}`,
          expires_at: hostedExpiry.toISOString() });
      }
      expect(init?.method).toBe("DELETE");
      expect(JSON.parse(String(init?.body))).toEqual({ retain_face_embeddings: false });
      deletes.push(input);
      return failDeletion ? new Response(null, { status: 503 }) : Response.json({ face_retention_outcome: "none" });
    });

    try {
      const start = (await import("@/app/api/id-check/didit-sandbox/start/route")).POST;
      const webhook = (await import("@/app/api/id-check/didit-sandbox/webhook/route")).POST;
      const { currentIdentityProviderStatus, recordSandboxIdentityReview } = await import("../identity-provider");
      const { deleteAccount, processDeletionCleanup } = await import("../account-deletion");
      const route = "/api/id-check/didit-sandbox/start";

      vi.stubEnv("DIDIT_SANDBOX_API_KEY", "sk_live_must_not_be_used");
      expect((await start(post(route))).status).toBe(404);
      vi.stubEnv("DIDIT_SANDBOX_API_KEY", "sk_test_synthetic");
      expect((await start(post(route, "https://unrelated.example"))).status).toBe(403);
      signedIn = existingMember;
      expect((await start(post(route))).headers.get("location")).toBe(base + "/verify?lang=de");
      expect(starts).toHaveLength(0);
      signedIn = tester;
      // Nobody reaches Didit without agreeing to the automated comparison.
      expect((await start(post(route, base, "de", false))).headers.get("location")).toBe(base + "/verify?lang=de");
      expect(starts).toHaveLength(0);

      expect((await start(post(route))).headers.get("location")).toMatch(/^https:\/\/verify\.didit\.me\/de\/session\//);
      expect((await start(post(route))).headers.get("location")).toBe(`https://verify.didit.me/de/session/${starts[0]}`);
      expect((await start(post(route, base, "en"))).headers.get("location")).toBe(`https://verify.didit.me/de/session/${starts[0]}`);
      expect(starts).toHaveLength(1);
      const [attempt] = await db`SELECT expires_at FROM identity_provider_attempts WHERE user_id = ${tester}`;
      expect(new Date(attempt.expires_at).toISOString()).toBe(hostedExpiry.toISOString());
      expect((await webhook(signedEvent(starts[0], "Approved", { environment: "live" }))).status).toBe(401);
      const eventId = randomUUID();
      expect((await webhook(signedEvent(starts[0], "Declined", { eventId }))).status).toBe(204);
      expect((await webhook(signedEvent(starts[0], "Declined", { eventId }))).status).toBe(204);
      expect(await currentIdentityProviderStatus(tester)).toBe("inconclusive");
      expect(await recordSandboxIdentityReview(tester, existingMember, "provider-result-verified")).toBeNull();

      expect((await start(post(route))).headers.get("location")).toMatch(/^https:\/\/verify\.didit\.me\/de\/session\//);
      expect(starts).toHaveLength(2);
      expect((await webhook(signedEvent(starts[0], "Approved"))).status).toBe(204);
      expect(await currentIdentityProviderStatus(tester)).toBe("pending");
      await db`update identity_provider_attempts set created_at=now()-interval '2 hours',
        expires_at=now()-interval '1 hour' where session_ref=${starts[1]}`;
      expect(await currentIdentityProviderStatus(tester)).toBe("expired");
      expect((await start(post(route))).status).toBe(303);
      expect(starts).toHaveLength(3);

      expect((await webhook(signedEvent(starts[2], "Approved"))).status).toBe(204);
      expect(await currentIdentityProviderStatus(tester)).toBe("verified");
      const review = await recordSandboxIdentityReview(tester, existingMember, "provider-result-verified");
      expect(review?.task).toEqual(expect.any(Number));
      const [person] = await db`select id_check_status, community_approved_at, community_activated_at from users where id=${tester}`;
      expect(person).toEqual({ id_check_status: "verified", community_approved_at: null, community_activated_at: null });

      expect(await processDeletionCleanup([review!.task!])).toMatchObject({ failed: 1 });
      failDeletion = false;
      expect(await processDeletionCleanup([review!.task!])).toMatchObject({ done: 1 });
      const [task] = await db`select ref, done_at, last_error from deletion_cleanup where id=${review!.task}`;
      expect(task).toMatchObject({ ref: "", done_at: expect.any(Date), last_error: null });
      expect(await deleteAccount(tester)).toMatchObject({ deleted: true });
      expect(await currentIdentityProviderStatus(tester)).toBeNull();
      expect((await webhook(signedEvent(starts[2], "Approved"))).status).toBe(404);
      expect(deletes.every(url => /^https:\/\/verification\.didit\.me\/v3\/session\/[0-9a-f-]+\/delete\/$/.test(url))).toBe(true);
      await createUser(db, tester, { idCheckStatus: "none" });
      expect(await currentIdentityProviderStatus(tester)).toBeNull();
      expect((await start(post(route))).status).toBe(303);
      expect(await currentIdentityProviderStatus(tester)).toBe("pending");
      const pendingRef = starts.at(-1);
      if (!pendingRef) throw new Error("Missing synthetic reapplication session.");
      expect(pendingRef).not.toBe(starts[0]);
      expect(await deleteAccount(tester)).toMatchObject({ deleted: true });
      expect(deletes).toContain(`https://verification.didit.me/v3/session/${pendingRef}/delete/`);
      const [retained] = await db`select id from identity_provider_attempts where session_ref=${pendingRef}`;
      expect(retained).toBeUndefined();
    } finally {
      vi.unstubAllEnvs();
      vi.unstubAllGlobals();
    }
  });
});
