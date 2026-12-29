/**
 * Authentication: sign in with Telegram.
 *
 * The community lives on Telegram, so the Telegram account is the identity:
 * it is the only way to sign in. No passwords, no email. See
 * src/lib/telegram.ts for how Telegram's ID token becomes a user, and
 * syncTelegramIdentity() below for how the @username stays current.
 *
 * Local development and Vercel Preview can enable code-protected demo sign-in.
 * See src/lib/dev-sign-in.ts.
 */
import { developmentTrustedOrigins } from "./lan";
import { betterAuth, type BetterAuthOptions } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { genericOAuth } from "better-auth/plugins";
import { nextCookies } from "better-auth/next-js";
import { and, eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import * as schema from "@/db/schema";
import { isTelegramConfigured } from "./env";
import { devSignIn, isDevSignInEnabled } from "./dev-sign-in";
import { telegramBrowserSignIn } from "./telegram-browser-auth";
import {
  TELEGRAM_PROVIDER_ID, TELEGRAM_DISCOVERY_URL, TELEGRAM_SCOPES,
  telegramUserInfo, telegramIdentity, claimsFromStoredIdToken, type TelegramClaims,
} from "./telegram";

/** What both instances below share, so a session made by one is valid for the other. */
function sharedOptions() {
  return {
    database: drizzleAdapter(getDb(), {
      provider: "pg",
      schema: {
        user: schema.users,
        session: schema.sessions,
        account: schema.accounts,
        verification: schema.verifications,
      },
    }),

    secret: process.env.BETTER_AUTH_SECRET,
    baseURL: process.env.BETTER_AUTH_URL,
    trustedOrigins: developmentTrustedOrigins(process.env.BETTER_AUTH_URL),

    // Telegram is the only way in: no passwords, no email links.
    emailAndPassword: { enabled: false },
    // Profile edits use /api/profile, where SimbaCasa validates display names and portraits.
    disabledPaths: ["/update-user"],

    databaseHooks: {
      session: {
        create: { after: async (session) => { await syncTelegramIdentity(session.userId); await recordVisit(session.userId); } },
        // A session is renewed at most once a day, when its owner visits.
        update: { after: (session) => recordVisit(session.userId) },
      },
    },

    /**
     * telegramId, telegramHandle, bio, memberStatus, invitedById, isAdmin and isBanned are
     * deliberately NOT declared as additionalFields.
     *
     * They are SimbaCasa's own columns, written by syncTelegramIdentity(), the
     * profile form and the admin actions, and read through Drizzle —
     * better-auth never needs them.
     * Declaring them made it write an empty string for contactMethod while
     * leaving contactHandle null, which violates ck_users_contact_paired and
     * made every Google sign-in fail with an internal_server_error.
     */

    session: {
      expiresIn: 60 * 60 * 24 * 60, // 60 days
      updateAge: 60 * 60 * 24,      // refresh at most daily
      cookieCache: { enabled: true, maxAge: 5 * 60 },
    },
  } satisfies BetterAuthOptions;
}

/** Sign-in itself, behind /api/auth/*. Starting it downloads Telegram's sign-in settings. */
export function getAuth() {
  return betterAuth({
    ...sharedOptions(),
    // Starting a Telegram sign-in checks no secret here, so it gets the same allowance as every
    // other auth path. People at an event share one address.
    rateLimit: { customRules: { "/sign-in/social": { window: 10, max: 100 } } },
    plugins: [
      ...(isTelegramConfigured()
        ? [genericOAuth({
            config: [{
              providerId: TELEGRAM_PROVIDER_ID,
              discoveryUrl: TELEGRAM_DISCOVERY_URL,
              // Refuse to start rather than fall back to unverified tokens.
              requireIdTokenVerification: true,
              clientId: process.env.TELEGRAM_CLIENT_ID!,
              clientSecret: process.env.TELEGRAM_CLIENT_SECRET!,
              authentication: "basic",
              scopes: TELEGRAM_SCOPES,
              pkce: true,
              // Telegram has no userinfo endpoint. The ID token was verified
              // against Telegram's keys before this runs.
              getUserInfo: async (tokens) =>
                tokens.idToken
                  ? telegramUserInfo(claimsFromStoredIdToken(tokens.idToken) ?? {})
                  : null,
            }],
          }), telegramBrowserSignIn(process.env.TELEGRAM_CLIENT_ID!)]
        : []),
      ...(isDevSignInEnabled() ? [devSignIn()] : []),
      // Must stay last: it writes Set-Cookie headers for Next server actions.
      nextCookies(),
    ],
  });
}

/**
 * Reads and ends sessions, without the Telegram part: checking who is signed in
 * never contacts Telegram, so pages keep working when Telegram doesn't answer.
 */
export function getSessionAuth() {
  return betterAuth({ ...sharedOptions(), plugins: [nextCookies()] });
}

/** Unused accounts are deleted after two years (src/lib/data-retention-policy.ts), so a visit is remembered by date. */
async function recordVisit(userId: string): Promise<void> {
  await getDb().update(schema.users).set({ lastSeenAt: new Date() }).where(eq(schema.users.id, userId));
}

/**
 * Copy the Telegram ID and @username onto the user, on every sign-in.
 *
 * Usernames can change or be removed in Telegram, so a copy taken once would
 * go stale. Reads the ID token better-auth stored on the account at sign-in.
 */
async function syncTelegramIdentity(userId: string): Promise<void> {
  const db = getDb();
  const [account] = await db.select({ idToken: schema.accounts.idToken })
    .from(schema.accounts)
    .where(and(eq(schema.accounts.userId, userId),
      eq(schema.accounts.providerId, TELEGRAM_PROVIDER_ID)))
    .limit(1);
  const claims: TelegramClaims | null = account?.idToken
    ? claimsFromStoredIdToken(account.idToken)
    : null;
  if (!claims) return;

  const { telegramId, telegramHandle } = telegramIdentity(claims);
  await db.update(schema.users)
    .set({
      telegramHandle,
      ...(telegramId !== null ? {
        telegramId,
        botDmStatus: sql`case when ${schema.users.telegramId} is distinct from ${telegramId}
          then 'unknown' else ${schema.users.botDmStatus} end`,
      } : {}),
      updatedAt: new Date(),
    })
    .where(eq(schema.users.id, userId));
}
