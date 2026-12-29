import { randomBytes, timingSafeEqual } from "node:crypto";
import type { BetterAuthPlugin } from "better-auth";
import { APIError, createAuthEndpoint, createAuthMiddleware } from "better-auth/api";

const COOKIE = "telegram_browser_sign_in";
const MINUTES = 10;

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/**
 * The server's half of signing in inside Telegram's own browser (telegram-browser-sign-in.ts).
 * Each attempt gets a one-time code, kept in a signed cookie and written into Telegram's token,
 * so a token only works in the browser that asked for it, and only for that attempt.
 */
export function telegramBrowserSignIn(clientId: string) {
  return {
    id: "telegram-browser-sign-in",
    endpoints: {
      telegramBrowserSignIn: createAuthEndpoint("/telegram/browser-sign-in", { method: "POST" }, async ctx => {
        const nonce = randomBytes(32).toString("base64url");
        const cookie = ctx.context.createAuthCookie(COOKIE, { maxAge: MINUTES * 60 });
        await ctx.setSignedCookie(cookie.name, nonce, ctx.context.secret, cookie.attributes);
        return ctx.json({ clientId, nonce });
      }),
    },
    hooks: {
      before: [{
        matcher: ctx => ctx.path === "/sign-in/social" && Boolean(ctx.body?.idToken),
        handler: createAuthMiddleware(async ctx => {
          const cookie = ctx.context.createAuthCookie(COOKIE);
          const expected = await ctx.getSignedCookie(cookie.name, ctx.context.secret);
          const given: unknown = ctx.body.idToken.nonce;
          ctx.setCookie(cookie.name, "", { ...cookie.attributes, maxAge: 0 });
          if (!expected || typeof given !== "string" || !same(expected, given)) {
            throw new APIError("UNAUTHORIZED", { message: "This sign-in has expired. Please try again." });
          }
        }),
      }],
    },
  } satisfies BetterAuthPlugin;
}
