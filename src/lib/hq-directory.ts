import { getVercelOidcToken } from "@vercel/oidc";

/**
 * Google's sign-in token does not say whether two-step verification was used, and a
 * new account may sign in during its setup period without it. So before HQ lets a
 * Google account in, it asks the organisation's directory whether that person has
 * two-step verification turned on.
 *
 * There is no stored key. Vercel gives each production request a short-lived identity
 * token; Google trusts it (workload identity pool "vercel", production only) and lets
 * it act for a few minutes as the "HQ directory reader", whose only admin privilege is
 * Users → Read. Fails closed: no identity, no answer or "not enrolled" mean no entry.
 */
const directoryScope = "https://www.googleapis.com/auth/admin.directory.user.readonly";
const timeout = () => AbortSignal.timeout(8_000);
type Env = Record<string, string | undefined>;

async function json(response: Response, what: string) {
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(`HQ directory ${what} failed (${response.status})`);
  return body;
}

async function directoryToken(env: Env, vercelToken: () => Promise<string>) {
  const provider = env.HQ_GOOGLE_WIF_PROVIDER, account = env.HQ_GOOGLE_DIRECTORY_ACCOUNT;
  if (!provider || !account) throw new Error("HQ directory access not configured");
  const exchanged = await json(await fetch("https://sts.googleapis.com/v1/token", {
    method: "POST", redirect: "error", cache: "no-store", signal: timeout(),
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      grantType: "urn:ietf:params:oauth:grant-type:token-exchange",
      audience: `//iam.googleapis.com/${provider}`,
      scope: "https://www.googleapis.com/auth/cloud-platform",
      requestedTokenType: "urn:ietf:params:oauth:token-type:access_token",
      subjectTokenType: "urn:ietf:params:oauth:token-type:jwt",
      subjectToken: await vercelToken(),
    }),
  }), "token exchange");
  const impersonated = await json(await fetch(
    `https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/${encodeURIComponent(account)}:generateAccessToken`,
    {
      method: "POST", redirect: "error", cache: "no-store", signal: timeout(),
      headers: { "content-type": "application/json", authorization: `Bearer ${exchanged.access_token}` },
      body: JSON.stringify({ scope: [directoryScope], lifetime: "300s" }),
    },
  ), "reader token");
  if (typeof impersonated.accessToken !== "string") throw new Error("HQ directory reader token missing");
  return impersonated.accessToken as string;
}

/** True only if Google's directory says this person has two-step verification turned on. */
export async function hasTwoStepVerification(
  subject: string, env: Env = process.env, vercelToken: () => Promise<string> = getVercelOidcToken,
) {
  const token = await directoryToken(env, vercelToken);
  const user = await json(await fetch(
    `https://admin.googleapis.com/admin/directory/v1/users/${encodeURIComponent(subject)}?projection=basic&fields=isEnrolledIn2Sv,suspended`,
    { redirect: "error", cache: "no-store", signal: timeout(), headers: { authorization: `Bearer ${token}` } },
  ), "lookup");
  return user.isEnrolledIn2Sv === true && user.suspended !== true;
}
