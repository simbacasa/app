import { allowedLane, issueFederatedHqSession } from "@/lib/hq-session";
import { exchangeHqCode } from "@/lib/hq-oidc";
import { hasTwoStepVerification } from "@/lib/hq-directory";
import { consumeChallenge, hqCallback, hqLoginRedirect } from "@/lib/hq-oidc-flow";

export async function GET(request: Request) {
  const lane = await allowedLane().catch(() => null);
  if (lane?.kind !== "oidc") return new Response(null, { status: 403 });
  try {
    const params = new URL(request.url).searchParams;
    const codes = params.getAll("code"), states = params.getAll("state");
    if (codes.length !== 1 || !codes[0] || codes[0].length > 4096 || states.length !== 1 || params.has("error")) {
      throw new Error("Invalid HQ callback");
    }
    const challenge = await consumeChallenge(states[0]);
    if (!challenge) throw new Error("Invalid HQ challenge");
    const identity = await exchangeHqCode({ ...challenge, code: codes[0], redirectUri: hqCallback(lane.origin) });
    if (process.env.HQ_OIDC_PROVIDER === "google" && !await hasTwoStepVerification(identity.subject)) {
      throw new Error("Two-step verification is not turned on for this account");
    }
    await issueFederatedHqSession(identity);
    return hqLoginRedirect(new URL("/admin", lane.origin).href);
  } catch (error) {
    // The reason only, never tokens or codes, so refused staff sign-ins can be diagnosed.
    console.warn("HQ sign-in refused:", error instanceof Error ? error.message || error.name : "unknown");
    return hqLoginRedirect(new URL("/admin/login?error=1", lane.origin).href);
  }
}
