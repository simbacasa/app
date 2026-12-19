import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { diditProvider } from "./didit-sandbox";
import type { ProviderIdentityStatus } from "./identity-provider";

const envelope = z.object({
  webhook_type: z.literal("status.updated"),
  environment: z.literal("sandbox").optional(),
  application_id: z.string().uuid().optional(),
  workflow_id: z.string().uuid().optional(),
  event_id: z.string().regex(/^[A-Za-z0-9_-]{1,128}$/),
  session_id: z.string().uuid(),
  status: z.enum(["Not Started", "In Progress", "Approved", "In Review", "Declined", "Expired", "Abandoned", "Kyc Expired"]),
});

const statusMap: Record<z.infer<typeof envelope>["status"], ProviderIdentityStatus> = {
  "Not Started": "pending",
  "In Progress": "pending",
  Approved: "verified",
  "In Review": "inconclusive",
  Declined: "inconclusive",
  Expired: "expired",
  Abandoned: "expired",
  "Kyc Expired": "expired",
};

/** Raw-body X-Signature path for the sandbox adapter. Never logs or returns the decision payload. */
export function authenticateDiditIdentityEvent(
  rawBody: Uint8Array, headers: Headers, secret: string, now = new Date(), sandbox?: { workflowId: string; applicationId: string },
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
    if (!event.success || (sandbox && (event.data.environment !== "sandbox" || event.data.workflow_id !== sandbox.workflowId
      || event.data.application_id !== sandbox.applicationId))) return null;
    return {
      provider: sandbox ? diditProvider : "didit",
      ...(sandbox ? { applicationId: sandbox.applicationId } : {}),
      sessionRef: event.data.session_id,
      eventRef: event.data.event_id,
      status: statusMap[event.data.status],
    };
  } catch {
    return null;
  }
}
