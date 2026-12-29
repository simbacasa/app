/**
 * Test accounts, kept on purpose next to Telegram sign-in (Ezequiel, 9 Dec 2026):
 *
 *  - Local development (`npm run dev` on localhost): one click, on by default,
 *    no setting needed. Set ENABLE_LOCAL_TEST_SIGN_IN=0 to turn it off.
 *  - Vercel Preview: only with TEST_SIGN_IN_CODE (16+ characters), typed in.
 *  - Production: never. Telegram only.
 */
import { createAuthEndpoint } from "better-auth/api";
import { setSessionCookie } from "better-auth/cookies";
import type { BetterAuthPlugin } from "better-auth";
import { z } from "zod";
import { timingSafeEqual } from "node:crypto";

/**
 * Seed members from scripts/seed.ts, chosen to cover the cases worth trying. Hana, Ivo and Juno
 * exist only on staging (scripts/staging-test-applicants.mjs). Missing accounts aren't offered.
 */
export const DEV_TEST_MEMBERS = [
  { id: "u_anna", label: "Anna", note: "Admin" },
  { id: "u_cleo", label: "Cleo", note: "Approved member" },
  { id: "u_ben", label: "Ben", note: "Approved member · no Telegram handle" },
  { id: "u_dara", label: "Dara", note: "Identity verification" },
  { id: "u_eli", label: "Eli", note: "Approved member · no Telegram handle" },
  { id: "u_finn", label: "Finn", note: "Waiting for review" },
  { id: "u_gil", label: "Gil", note: "Start onboarding" },
  { id: "u_hana", label: "Hana", note: "In the middle of an application" },
  { id: "u_ivo", label: "Ivo", note: "ID photos not accepted" },
  { id: "u_juno", label: "Juno", note: "No invitation" },
] as const;

export const LOCAL_OFFER_TEST_MEMBERS = [
  { id: "demo_approved_unpaid_robin", label: "Robin", note: "Approved · joining contribution unpaid" },
  { id: "demo_approved_unconfirmed_ellis", label: "Ellis", note: "Approved · free activation unconfirmed" },
  { id: "demo_host_mira", label: "Mira", note: "Approved demo host" },
  { id: "demo_host_jules", label: "Jules", note: "Approved demo host" },
  { id: "demo_host_lina", label: "Lina", note: "Approved demo host" },
  { id: "demo_host_noah", label: "Noah", note: "Approved demo host" },
  { id: "demo_fresh_applicant_alex", label: "Alex", note: "Start a new application" },
  { id: "demo_fresh_applicant_sam", label: "Sam", note: "Start a new application" },
  { id: "demo_fresh_applicant_ines", label: "Ines", note: "Start a new application" },
  { id: "demo_fresh_applicant_remy", label: "Remy", note: "Start a new application" },
] as const;

export function getDevTestMembers() {
  if (!isDevSignInEnabled()) return [];
  return isLocalDemoSignInEnabled() ? [...DEV_TEST_MEMBERS, ...LOCAL_OFFER_TEST_MEMBERS] : DEV_TEST_MEMBERS;
}

function isLoopbackUrl(value: string | undefined): boolean {
  if (!value) return false;
  try {
    const { hostname, protocol } = new URL(value);
    return (protocol === "http:" || protocol === "https:")
      && ["localhost", "127.0.0.1", "[::1]"].includes(hostname);
  } catch {
    return false;
  }
}

export function isLocalDemoSignInEnabled(): boolean {
  return process.env.NODE_ENV === "development"
    && !process.env.VERCEL_ENV
    && process.env.ENABLE_LOCAL_TEST_SIGN_IN !== "0"
    && isLoopbackUrl(process.env.BETTER_AUTH_URL);
}

export function isDevSignInEnabled(): boolean {
  if (isLocalDemoSignInEnabled()) return true;
  const deployment = process.env.VERCEL_ENV;
  const localDevelopment = process.env.NODE_ENV === "development" && !deployment;
  const codeLength = process.env.TEST_SIGN_IN_CODE?.trim().length ?? 0;
  return (localDevelopment || deployment === "preview") && codeLength >= 16 && codeLength <= 200;
}

function codeMatches(given: string | undefined): boolean {
  const expected = process.env.TEST_SIGN_IN_CODE;
  if (!expected || !given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function devSignIn() {
  return {
    id: "dev-sign-in",
    endpoints: {
      devSignIn: createAuthEndpoint("/dev/sign-in", {
        method: "POST",
        body: z.object({ userId: z.string(), code: z.string().max(200).optional() }),
      }, async (ctx) => {
        // Belt and braces: the plugin is only registered when enabled.
        if (!getDevTestMembers().some((member) => member.id === ctx.body.userId)) {
          throw ctx.error("NOT_FOUND");
        }
        if (isLocalDemoSignInEnabled()) {
          if (!isLoopbackUrl(ctx.request?.url)) throw ctx.error("NOT_FOUND");
        } else if (!codeMatches(ctx.body.code)) {
          throw ctx.error("FORBIDDEN", { message: "That test code isn't right." });
        }
        const user = await ctx.context.internalAdapter.findUserById(ctx.body.userId);
        if (!user) {
          throw ctx.error("BAD_REQUEST", { message: "That test account is unavailable." });
        }
        const session = await ctx.context.internalAdapter.createSession(user.id);
        await setSessionCookie(ctx, { session, user });
        return ctx.json({ ok: true });
      }),
    },
  } satisfies BetterAuthPlugin;
}
