import { authenticateStripeIdentityWebhook, stripeIdentitySandboxConfig } from "@/lib/stripe-identity-sandbox";
import { syncStripeIdentity } from "@/lib/stripe-identity-events";
import { reportError } from "@/lib/report-error";

const events = new Set([
  "identity.verification_session.processing", "identity.verification_session.requires_input",
  "identity.verification_session.verified", "identity.verification_session.canceled", "identity.verification_session.redacted",
]);

export async function POST(request: Request) {
  const config = stripeIdentitySandboxConfig();
  if (!config) return new Response(null, { status: 404 });
  const signature = request.headers.get("stripe-signature");
  if (!signature || !request.body) return new Response(null, { status: 400 });
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 262_144) {
        await reader.cancel();
        return new Response(null, { status: 413 });
      }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const event = authenticateStripeIdentityWebhook(config, Buffer.concat(chunks), signature);
  if (!event || event.livemode !== (config.mode === "live")) return new Response(null, { status: 401 });
  if (!events.has(event.type)) return new Response(null, { status: 204 });
  const session = event.data.object;
  if (session.object !== "identity.verification_session" || !/^vs_[A-Za-z0-9]+$/.test(session.id)) {
    return new Response(null, { status: 400 });
  }
  try {
    const outcome = await syncStripeIdentity(config, session.id, event.id);
    // A provider callback can precede the local transaction committing the attempt.
    return new Response(null, { status: outcome === "unknown" && session.metadata?.simba_attempt ? 503 : 204 });
  } catch (error) {
    reportError(error, "ID check notice from Stripe");
    return new Response(null, { status: 503 });
  }
}
