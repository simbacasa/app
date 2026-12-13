import { requireHqOrigin } from "@/lib/hq-session";
import { hqOidcConfig, hqAuthorizationParameters } from "@/lib/hq-oidc";
import { createChallenge, hqCallback, hqLoginRedirect } from "@/lib/hq-oidc-flow";

export async function POST() {
  const lane = await requireHqOrigin().catch(() => null);
  if (lane?.kind !== "oidc") return new Response(null, { status: 403 });
  try {
    const config = hqOidcConfig();
    const { state, nonce, codeChallenge } = await createChallenge();
    const url = new URL(config.authorizationUrl);
    url.search = new URLSearchParams({
      client_id: config.clientId, redirect_uri: hqCallback(lane.origin), response_type: "code",
      scope: "openid email", state, nonce, code_challenge: codeChallenge, code_challenge_method: "S256",
      ...hqAuthorizationParameters(config),
    }).toString();
    return hqLoginRedirect(url.href);
  } catch {
    return hqLoginRedirect(new URL("/admin/login?error=1", lane.origin).href);
  }
}
