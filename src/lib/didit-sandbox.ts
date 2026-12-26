import { createHmac } from "node:crypto";
import { z } from "zod";

import { identityChecksMode, identityTesters } from "./hosted-identity-policy";
export { diditProvider } from "./hosted-identity-policy";
const validitySeconds = 3600;
const endpoint = "https://verification.didit.me/v3/session/";
const uuid = z.string().uuid();

/** The test account's settings are DIDIT_SANDBOX_*, the real account's are DIDIT_LIVE_*. */
function readDiditConfig(mode: "sandbox" | "live", env: NodeJS.ProcessEnv) {
  const setting = (name: string) => env[`DIDIT_${mode === "live" ? "LIVE" : "SANDBOX"}_${name}`];
  const apiKey = setting("API_KEY");
  const application = uuid.safeParse(setting("APPLICATION_ID"));
  const workflow = uuid.safeParse(setting("WORKFLOW_ID"));
  const webhookSecret = setting("WEBHOOK_SECRET");
  // Everyone can use it. A list of ids can still narrow the test account to named testers.
  const testers = identityTesters(mode === "live" ? "*" : setting("USER_IDS") || "*");
  if (!apiKey || apiKey.startsWith("sk_test_") !== (mode === "sandbox")
    || !webhookSecret || !workflow.success || !application.success || !testers) return null;
  return { mode, apiKey, applicationId: application.data, workflowId: workflow.data, webhookSecret, testers };
}

export function diditConfig(env = process.env) {
  const mode = identityChecksMode(env);
  return mode && readDiditConfig(mode, env);
}

type DiditConfig = NonNullable<ReturnType<typeof diditConfig>>;
const responseSession = z.object({ session_id: uuid, url: z.string().url(), expires_at: z.iso.datetime({ offset: true }) });

/** These HTTP responses explicitly refuse creation. A timeout is ambiguous. */
export class DiditSandboxCreateRefused extends Error {}

export async function createSandboxHostedSession(config: DiditConfig, attemptKey: string, callback: URL) {
  const opaque = createHmac("sha256", config.webhookSecret).update(attemptKey).digest("hex");
  const create = (returnUrl: URL) => fetch(endpoint, {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": config.apiKey, "Idempotency-Key": opaque },
    body: JSON.stringify({
      workflow_id: config.workflowId, vendor_data: opaque, callback: returnUrl.toString(),
      session_expiration_time: validitySeconds,
    }),
    redirect: "error", cache: "no-store", signal: AbortSignal.timeout(8000),
  });
  let response = await create(callback);
  if (response.status === 409) {
    const error = await response.json().catch(() => null);
    if (error?.code === "idempotency_key_reused") {
      // A pending session may have been started in the other language.
      const originalCallback = new URL(callback);
      if (originalCallback.searchParams.has("lang")) originalCallback.searchParams.delete("lang");
      else originalCallback.searchParams.set("lang", "de");
      response = await create(originalCallback);
    }
  }
  if ([401, 403, 429].includes(response.status)) throw new DiditSandboxCreateRefused("Sandbox session creation refused.");
  if (!response.ok) throw new Error("Sandbox session creation failed.");
  const { session_id, url, expires_at } = responseSession.parse(await response.json());
  const hosted = new URL(url);
  if (hosted.origin !== "https://verify.didit.me" || !/^\/(?:[a-z]{2}(?:-[a-zA-Z]{2})?\/)?session\/[A-Za-z0-9_-]+\/?$/.test(hosted.pathname)
    || hosted.username || hosted.password) throw new Error("Unexpected hosted verification address.");
  return { sessionRef: session_id, hosted, expiresAt: new Date(expires_at) };
}

export async function deleteSandboxSession(scopedRef: string) {
  const [applicationId, sessionRef, extra] = scopedRef.split(":");
  // After production moves from test to real checks, the test sessions still have to be deleted with the test key.
  const mode = identityChecksMode();
  const config = mode && [readDiditConfig(mode, process.env), readDiditConfig("sandbox", process.env)]
    .find(candidate => candidate?.applicationId === applicationId);
  if (!config || extra !== undefined || !uuid.safeParse(sessionRef).success) throw new Error("Didit sandbox deletion is unavailable.");
  const response = await fetch(`${endpoint}${sessionRef}/delete/`, {
    method: "DELETE", headers: { "x-api-key": config.apiKey, "content-type": "application/json" },
    body: JSON.stringify({ retain_face_embeddings: false }), redirect: "error",
    cache: "no-store", signal: AbortSignal.timeout(8000),
  });
  // Didit now returns 200 after deletion. Older deployments return 204.
  // Sandbox credentials must retain access to the original workflow for 404 to mean absence.
  if (response.status !== 200 && response.status !== 204 && response.status !== 404) throw new Error("Didit sandbox deletion failed.");
}

export const diditStatuses = z.enum(["Not Started", "In Progress", "Awaiting User", "Resubmitted", "In Review", "Approved", "Declined", "Expired", "Abandoned", "Kyc Expired"]);

const decisionStatus = z.object({
  session_id: uuid,
  session_kind: z.literal("user"),
  status: diditStatuses,
});

type DiditAttempt = { sessionRef: string; providerApplicationId: string | null };

async function readDecision<T extends { session_id: string }>(attempt: DiditAttempt, shape: z.ZodType<T>, config: DiditConfig | null) {
  if (!config || attempt.providerApplicationId !== config.applicationId || !uuid.safeParse(attempt.sessionRef).success) return null;
  try {
    const response = await fetch(`${endpoint}${attempt.sessionRef}/decision/`, {
      headers: { "x-api-key": config.apiKey }, redirect: "error", cache: "no-store", signal: AbortSignal.timeout(3500),
    });
    if (!response.ok) return null;
    const parsed = shape.safeParse(await response.json());
    return parsed.success && parsed.data.session_id === attempt.sessionRef ? parsed.data : null;
  } catch {
    return null;
  }
}

/** Reads the state of a scoped attempt and nothing else. */
export async function readDiditDecisionStatus(attempt: DiditAttempt, config = diditConfig()) {
  return (await readDecision(attempt, decisionStatus, config))?.status ?? null;
}

const decisionIdentity = decisionStatus.extend({
  status: z.literal("Approved"),
  id_verifications: z.array(z.object({
    status: z.string().nullish(), first_name: z.string().nullish(), last_name: z.string().nullish(), date_of_birth: z.string().nullish(),
  })).nullish(),
});

/** Name and birth date of an approved check, only for src/lib/identity-code.ts. Never store, log or show them. */
export async function readDiditIdentity(attempt: DiditAttempt) {
  const id = (await readDecision(attempt, decisionIdentity, diditConfig()))?.id_verifications
    ?.find(check => check.status === "Approved" && check.date_of_birth);
  return id?.date_of_birth ? { firstName: id.first_name ?? "", lastName: id.last_name ?? "", birthDate: id.date_of_birth } : null;
}
