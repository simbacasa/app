import { reportError } from "./report-error";

/**
 * Asks Cloudflare Turnstile whether the token a form sent came from a person (docs/DECISIONS.md).
 * The check is on when both keys are set, so local copies and tests work without them.
 */
export async function passesBotCheck(token: unknown) {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret || !process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY) return true;
  if (typeof token !== "string" || !token || token.length > 2048) return false;
  try {
    const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ secret, response: token }), signal: AbortSignal.timeout(5000),
    });
    const result = await response.json() as { success?: boolean; "error-codes"?: string[] };
    if (result.success) return true;
    const reasons = result["error-codes"] ?? [];
    if (reasons.some(reason => reason === "invalid-input-response" || reason === "timeout-or-duplicate")) return false;
    throw new Error(`Turnstile: ${reasons.join(", ") || response.status}`);
  } catch (error) {
    // A wrong key or a problem at Cloudflare must not lock people out. The usual limits still apply.
    reportError(error, "Bot check");
    return true;
  }
}
