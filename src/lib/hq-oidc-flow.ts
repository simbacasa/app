import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getSql } from "@/db";

const challengeCookie = "__Host-simbacasa-hq-challenge";
const cookieOptions = { httpOnly: true, secure: true, sameSite: "lax", path: "/" } as const;
const random = () => randomBytes(32).toString("base64url");
const hash = (value: string) => createHash("sha256").update(value).digest("base64url");
export const hqCallback = (origin: string) => new URL("/admin/login/callback", origin).href;

export function hqLoginRedirect(url: string) {
  return NextResponse.redirect(url, {
    status: 303, headers: { "cache-control": "no-store", "referrer-policy": "no-referrer" },
  });
}

export async function createChallenge() {
  const jar = await cookies();
  const prior = jar.get(challengeCookie)?.value;
  const browser = random(), state = random(), nonce = random(), verifier = random();
  await getSql().begin(async (tx) => {
    await tx`DELETE FROM hq_oidc_challenges WHERE expires_at <= now() OR browser_hash = ${hash(prior ?? "")}`;
    await tx`INSERT INTO hq_oidc_challenges (browser_hash, state_hash, nonce, verifier, expires_at)
      VALUES (${hash(browser)}, ${hash(state)}, ${nonce}, ${verifier}, now() + interval '5 minutes')`;
  });
  jar.set(challengeCookie, browser, { ...cookieOptions, maxAge: 300 });
  return { state, nonce, codeChallenge: hash(verifier) };
}

export async function consumeChallenge(state: string) {
  const jar = await cookies();
  const browser = jar.get(challengeCookie)?.value;
  if (!browser || !/^[\w-]{43}$/.test(browser) || !/^[\w-]{43}$/.test(state)) return null;
  const [challenge] = await getSql()<Array<{ nonce: string; verifier: string }>>`
    DELETE FROM hq_oidc_challenges WHERE browser_hash = ${hash(browser)} AND state_hash = ${hash(state)}
      AND expires_at > now() RETURNING nonce, verifier
  `;
  if (challenge) jar.set(challengeCookie, "", { ...cookieOptions, maxAge: 0 });
  return challenge;
}
