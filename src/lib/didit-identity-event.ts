import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { diditProvider, diditStatuses } from "./didit-sandbox";
import type { IdentityFailureReason } from "./hosted-identity-policy";
import type { ProviderIdentityStatus } from "./identity-provider";

const envelope = z.object({
  webhook_type: z.literal("status.updated"),
  environment: z.enum(["sandbox", "live"]).optional(),
  application_id: z.string().uuid().optional(),
  workflow_id: z.string().uuid().optional(),
  event_id: z.string().regex(/^[A-Za-z0-9_-]{1,128}$/),
  session_id: z.string().uuid(),
  status: diditStatuses,
});

/** A check's state in our own terms. While it is pending, waitingFor says whose turn it is. */
export type ProviderReading = {
  status: ProviderIdentityStatus;
  failureReason?: IdentityFailureReason;
  waitingFor?: "applicant" | "provider";
};

const readings: Record<z.infer<typeof diditStatuses>, ProviderReading> = {
  "Not Started": { status: "pending", waitingFor: "applicant" },
  "In Progress": { status: "pending", waitingFor: "applicant" },
  "Awaiting User": { status: "pending", waitingFor: "applicant" },
  Resubmitted: { status: "pending", waitingFor: "applicant" },
  Approved: { status: "verified" },
  "In Review": { status: "inconclusive", failureReason: "human-review" },
  Declined: { status: "inconclusive" },
  Expired: { status: "expired" },
  Abandoned: { status: "expired" },
  "Kyc Expired": { status: "expired" },
};

export function diditReading(status: z.infer<typeof diditStatuses>) {
  return readings[status];
}

/** Raw-body X-Signature path for the Didit adapter. Never logs or returns the decision payload. */
export function authenticateDiditIdentityEvent(
  rawBody: Uint8Array, headers: Headers, secret: string, now = new Date(), config?: { mode: "sandbox" | "live"; workflowId: string; applicationId: string },
) {
  const signature = headers.get("x-signature");
  const timestamp = headers.get("x-timestamp");
  if (!secret || rawBody.byteLength > 262_144 || !signature || !/^[0-9a-f]{64}$/i.test(signature)
    || !timestamp || !/^\d{10}$/.test(timestamp) || Math.abs(now.getTime() - Number(timestamp) * 1000) > 300_000) {
    return null;
  }
  const expected = createHmac("sha256", secret).update(rawBody).digest();
  if (!timingSafeEqual(expected, Buffer.from(signature, "hex"))) return null;
  try {
    const event = envelope.safeParse(JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(rawBody)));
    if (!event.success || (config && (event.data.environment !== config.mode || event.data.workflow_id !== config.workflowId
      || event.data.application_id !== config.applicationId))) return null;
    const { status, failureReason } = diditReading(event.data.status);
    return {
      provider: config ? diditProvider : "didit",
      ...(config ? { applicationId: config.applicationId } : {}),
      sessionRef: event.data.session_id,
      eventRef: event.data.event_id,
      status, ...(failureReason ? { failureReason } : {}),
    };
  } catch {
    return null;
  }
}
