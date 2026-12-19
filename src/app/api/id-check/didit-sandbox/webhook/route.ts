import { authenticateDiditIdentityEvent } from "@/lib/didit-identity-event";
import { diditSandboxConfig } from "@/lib/didit-sandbox";
import { recordIdentityProviderEvent } from "@/lib/identity-provider";

export async function POST(request: Request) {
  const config = diditSandboxConfig();
  if (!config) return new Response(null, { status: 404 });
  if (!request.body) return new Response(null, { status: 400 });
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > 262_144) {
        await reader.cancel();
        return new Response(null, { status: 413 });
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const event = authenticateDiditIdentityEvent(Buffer.concat(chunks), request.headers, config.webhookSecret, new Date(), config);
  if (!event) return new Response(null, { status: 401 });
  const outcome = await recordIdentityProviderEvent(event);
  // A delivery can precede the session commit. Let Didit retry an unrecognised event.
  return new Response(null, { status: outcome === "unknown" ? 404 : 204 });
}
