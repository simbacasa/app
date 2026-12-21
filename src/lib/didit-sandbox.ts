import { isHostedStaging } from "./membership-contract";
import { createHmac } from "node:crypto";
import { z } from "zod";

import { sandboxIdentityEnvironment } from "./hosted-identity-policy";
export { diditProvider } from "./hosted-identity-policy";
const validitySeconds = 3600;
const endpoint = "https://verification.didit.me/v3/session/";
const uuid = z.string().uuid();

/**
 * Who may use the Didit sandbox: a comma-separated list of user ids, or "*" for every user.
 * "*" was chosen by Ezequiel on 19 Dec 2026 for local testing;
 * it is only reachable where sandboxIdentityEnvironment() allows (local development and hosted staging). Hosted staging requires explicit tester IDs.
 */
export function sandboxTesters(value: string | undefined): { has(userId: string): boolean } | null {
  const ids = (value ?? "").split(",").map(id => id.trim()).filter(Boolean);
  if (ids.length === 1 && ids[0] === "*") return { has: userId => !!userId };
  if (!ids.length || ids.includes("*")) return null;
  const set = new Set(ids);
  return { has: userId => set.has(userId) };
}

export function diditSandboxConfig(env = process.env) {

  const apiKey = env.DIDIT_SANDBOX_API_KEY;
  const application = uuid.safeParse(env.DIDIT_SANDBOX_APPLICATION_ID);
  const workflow = uuid.safeParse(env.DIDIT_SANDBOX_WORKFLOW_ID);
  const webhookSecret = env.DIDIT_SANDBOX_WEBHOOK_SECRET;
  const testerIds = env.DIDIT_SANDBOX_USER_IDS;
  if (isHostedStaging(env) && testerIds?.split(",").some(id => id.trim() === "*")) return null;
  const testers = sandboxTesters(testerIds);
  if (!sandboxIdentityEnvironment(env) || env.DIDIT_SANDBOX_ENABLED !== "true"
    || !apiKey?.startsWith("sk_test_") || !webhookSecret || !workflow.success || !application.success || !testers) return null;
  return { apiKey, applicationId: application.data, workflowId: workflow.data, webhookSecret, testers };
}

type SandboxConfig = NonNullable<ReturnType<typeof diditSandboxConfig>>;
const responseSession = z.object({ session_id: uuid, url: z.string().url(), expires_at: z.iso.datetime({ offset: true }) });

/** These HTTP responses explicitly refuse creation. A timeout is ambiguous. */
export class DiditSandboxCreateRefused extends Error {}

export async function createSandboxHostedSession(config: SandboxConfig, attemptKey: string, callback: URL) {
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
  const config = diditSandboxConfig();
  if (!config || applicationId !== config.applicationId || extra !== undefined || !uuid.safeParse(sessionRef).success) throw new Error("Didit sandbox deletion is unavailable.");
  const response = await fetch(`${endpoint}${sessionRef}/delete/`, {
    method: "DELETE", headers: { "x-api-key": config.apiKey, "content-type": "application/json" },
    body: JSON.stringify({ retain_face_embeddings: false }), redirect: "error",
    cache: "no-store", signal: AbortSignal.timeout(8000),
  });
  // Didit now returns 200 after deletion. Older deployments return 204.
  // Sandbox credentials must retain access to the original workflow for 404 to mean absence.
  if (response.status !== 200 && response.status !== 204 && response.status !== 404) throw new Error("Didit sandbox deletion failed.");
}
