import { createRemoteJWKSet, customFetch, jwtVerify, type JWTVerifyGetKey } from "jose";

const googleIssuer = "https://accounts.google.com";

type HqIdentityPolicy = { issuer: string; clientId: string } & (
  { provider?: "oidc"; acr: string } | { provider: "google"; hostedDomain: string }
);

export function hqOidcConfig(env = process.env) {
  function https(value: string | undefined) {
    const url = new URL(value ?? "");
    if (url.protocol !== "https:" || url.username || url.password || url.hash || url.search) {
      throw new Error("Invalid HQ OIDC endpoint");
    }
    return value!;
  }
  const clientId = env.HQ_OIDC_CLIENT_ID;
  const secret = env.HQ_OIDC_CLIENT_SECRET;
  if (env.HQ_OIDC_PROVIDER === "google") {
    const hostedDomain = env.HQ_GOOGLE_HOSTED_DOMAIN?.trim().toLowerCase();
    if (env.HQ_OIDC_ISSUER !== googleIssuer || !hostedDomain
        || !/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(hostedDomain)
        || !clientId?.endsWith(".apps.googleusercontent.com") || !secret) {
      throw new Error("Incomplete HQ Google configuration");
    }
    return {
      provider: "google" as const, hostedDomain, clientId, secret, issuer: googleIssuer,
      authorizationUrl: "https://accounts.google.com/o/oauth2/v2/auth",
      tokenUrl: "https://oauth2.googleapis.com/token", jwksUrl: "https://www.googleapis.com/oauth2/v3/certs",
    };
  }
  if (env.HQ_OIDC_PROVIDER && env.HQ_OIDC_PROVIDER !== "oidc") throw new Error("Unknown HQ provider");
  const acr = env.HQ_OIDC_MFA_ACR;
  if (!clientId || !secret || !acr) throw new Error("Incomplete HQ OIDC configuration");
  return {
    issuer: https(env.HQ_OIDC_ISSUER), authorizationUrl: https(env.HQ_OIDC_AUTHORIZATION_URL),
    tokenUrl: https(env.HQ_OIDC_TOKEN_URL), jwksUrl: https(env.HQ_OIDC_JWKS_URL),
    provider: "oidc" as const, clientId, secret, acr,
  };
}

export async function verifyHqIdentity(
  token: string, key: JWTVerifyGetKey,
  policy: HqIdentityPolicy,
  nonce: string,
) {
  const { issuer, clientId } = policy;
  const { payload } = await jwtVerify(token, key, {
    issuer, audience: clientId, algorithms: policy.provider === "google" ? ["RS256"] : ["RS256", "ES256"],
    requiredClaims: policy.provider === "google" ? ["exp", "iat", "sub"] : ["exp", "iat", "sub", "auth_time"],
    clockTolerance: 30,
  });
  const now = Math.floor(Date.now() / 1000);
  // Google rarely reports how someone signed in. The organisation enforces two-step
  // verification for every account, so the managed domain (hd) is the evidence. If
  // Google does report amr, it must include mfa.
  const mfaConfirmed = policy.provider === "google"
    ? issuer === googleIssuer && payload.hd === policy.hostedDomain
      && (payload.amr === undefined || (Array.isArray(payload.amr) && payload.amr.includes("mfa")))
    : payload.acr === policy.acr;
  const freshMfaProven = typeof payload.auth_time === "number" &&
    (policy.provider !== "google" || (Array.isArray(payload.amr) && payload.amr.includes("mfa")));
  if (policy.provider === "google" && payload.auth_time === undefined) payload.auth_time = payload.iat;
  const maxAuthenticationAge = policy.provider === "google" ? 12 * 60 * 60 : 600;
  if (payload.nonce !== nonce || !mfaConfirmed || payload.email_verified !== true
      || typeof payload.auth_time !== "number" || !Number.isInteger(payload.auth_time)
      || payload.auth_time < now - maxAuthenticationAge || payload.auth_time > now + 30
      || typeof payload.iat !== "number" || payload.iat > now + 30
      || typeof payload.email !== "string" || !payload.email.trim() || payload.email.length > 254
      || typeof payload.sub !== "string" || !payload.sub || payload.sub.length > 255
      || ((Array.isArray(payload.aud) && payload.aud.length > 1 || payload.azp !== undefined)
        && payload.azp !== clientId)) throw new Error("HQ identity requirements were not met");
  const mfaAt = new Date(payload.auth_time * 1000);
  return { issuer, subject: payload.sub, email: payload.email.trim().toLowerCase(), mfaAt,
    freshMfaAt: freshMfaProven ? mfaAt : null };
}

export function hqAuthorizationParameters(config: HqIdentityPolicy): Record<string, string> {
  return config.provider === "google"
    ? {
      hd: config.hostedDomain, prompt: "select_account",
      claims: JSON.stringify({ id_token: { amr: { essential: true }, auth_time: { essential: true } } }),
    }
    : { acr_values: config.acr, max_age: "0" };
}

const keySets = new Map<string, JWTVerifyGetKey>();

export async function exchangeHqCode({
  code, verifier, nonce, redirectUri,
}: { code: string; verifier: string; nonce: string; redirectUri: string }) {
  const config = hqOidcConfig();
  const encode = (value: string) => new URLSearchParams({ v: value }).toString().slice(2);
  const credentials = Buffer.from([config.clientId, config.secret].map(encode).join(":")).toString("base64");
  const body = new URLSearchParams({ grant_type: "authorization_code", code, code_verifier: verifier, redirect_uri: redirectUri });
  const headers: Record<string, string> = { "content-type": "application/x-www-form-urlencoded" };
  if (config.provider === "google") {
    body.set("client_id", config.clientId);
    body.set("client_secret", config.secret);
  } else {
    headers.authorization = `Basic ${credentials}`;
  }
  const response = await fetch(config.tokenUrl, {
    method: "POST", redirect: "error", cache: "no-store", signal: AbortSignal.timeout(8_000),
    headers, body,
  });
  if (!response.ok) throw new Error("HQ token exchange failed");
  const { id_token: token } = await response.json();
  if (typeof token !== "string" || token.length > 32_768) throw new Error("Invalid HQ identity token");
  let keys = keySets.get(config.jwksUrl);
  if (!keys) {
    keys = createRemoteJWKSet(new URL(config.jwksUrl), {
      [customFetch]: (url, options) => fetch(url, { ...options, redirect: "error" }),
    });
    keySets.set(config.jwksUrl, keys);
  }
  return verifyHqIdentity(token, keys, config, nonce);
}
