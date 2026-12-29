/**
 * Telegram sign-in from start to finish, through the real route, against a
 * stand-in for oauth.telegram.org. Nothing ever reaches Telegram.
 */
import { describe, it, expect, vi, beforeAll, beforeEach, afterAll, afterEach } from "vitest";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { hasTestDatabase, testSql } from "@/test/db-fixtures";

let pageHeaders = new Headers();
vi.mock("next/headers", () => ({ headers: async () => pageHeaders }));

const TELEGRAM = "https://oauth.telegram.org";
const SITE = "http://localhost:4000";
const subject = "itest_tg_member";

describe.skipIf(!hasTestDatabase)("Telegram sign-in", () => {
  const db = hasTestDatabase ? testSql() : null!;
  let telegramKeys: CryptoKeyPair;
  let signingKeys: CryptoKeyPair;
  let username: string;
  let nonce: string | null;
  let answers: boolean;
  let contacts: number;

  const removeMembers = () => db`DELETE FROM users WHERE email LIKE 'itest\\_tg\\_%@users.telegram.invalid'`;
  const members = () => db`SELECT u.id, u.telegram_handle FROM users u JOIN accounts a ON a.user_id = u.id WHERE a.account_id = ${subject}`;
  const sessions = () => db`SELECT s.id FROM sessions s JOIN accounts a ON a.user_id = s.user_id WHERE a.account_id = ${subject}`;

  beforeAll(async () => { telegramKeys = await generateKeyPair("RS256") as CryptoKeyPair; });
  beforeEach(async () => {
    await removeMembers();
    vi.stubEnv("BETTER_AUTH_SECRET", "test-secret-test-secret-test-secret-123");
    vi.stubEnv("BETTER_AUTH_URL", SITE);
    vi.stubEnv("TELEGRAM", "on");
    vi.stubEnv("TELEGRAM_CLIENT_ID", "4242");
    vi.stubEnv("TELEGRAM_CLIENT_SECRET", "stand-in");
    signingKeys = telegramKeys;
    username = "first_name";
    nonce = null;
    answers = true;
    contacts = 0;
    vi.stubGlobal("fetch", async (input: string | URL | Request) => {
      const url = input instanceof Request ? input.url : String(input);
      if (!url.startsWith(TELEGRAM)) throw new Error(`unexpected request to ${url}`);
      contacts++;
      if (!answers) throw new TypeError("fetch failed");
      if (url.endsWith("/openid-configuration")) return Response.json({
        issuer: TELEGRAM, authorization_endpoint: `${TELEGRAM}/auth`, token_endpoint: `${TELEGRAM}/token`,
        jwks_uri: `${TELEGRAM}/jwks.json`, id_token_signing_alg_values_supported: ["RS256"],
      });
      if (url.endsWith("/jwks.json")) return Response.json({
        keys: [{ ...await exportJWK(telegramKeys.publicKey), kid: "telegram", alg: "RS256", use: "sig" }],
      });
      return Response.json({
        access_token: "stand-in", token_type: "Bearer", expires_in: 3600,
        id_token: await new SignJWT({ id: 990042, name: "Test Member", preferred_username: username, nonce })
          .setProtectedHeader({ alg: "RS256", kid: "telegram" }).setIssuer(TELEGRAM).setAudience("4242")
          .setSubject(subject).setIssuedAt().setExpirationTime("1h").sign(signingKeys.privateKey),
      });
    });
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
  afterAll(async () => { await removeMembers(); await db.end(); });

  async function send(path: string, cookie = "", body?: unknown) {
    const route = await import("@/app/api/auth/[...all]/route");
    return route[body ? "POST" : "GET"](new Request(`${SITE}/api/auth${path}`, {
      method: body ? "POST" : "GET",
      headers: { origin: SITE, "content-type": "application/json", cookie },
      body: body ? JSON.stringify(body) : undefined,
    }));
  }
  const cookies = (response: Response) => response.headers.getSetCookie().map(value => value.split(";")[0]).join("; ");

  async function signIn() {
    const start = await send("/sign-in/social", "", {
      provider: "telegram", callbackURL: "/explore", errorCallbackURL: "/sign-in",
    });
    const telegram = new URL((await start.clone().json()).url);
    nonce = telegram.searchParams.get("nonce");
    const back = await send(`/callback/telegram?code=code&state=${encodeURIComponent(telegram.searchParams.get("state")!)}`, cookies(start));
    return { location: back.headers.get("location"), cookie: cookies(back) };
  }
  /** What Telegram's script hands over inside Telegram's own browser. */
  const telegramToken = (forNonce: string) => new SignJWT({ id: 990042, name: "Test Member", preferred_username: username, nonce: forNonce })
    .setProtectedHeader({ alg: "RS256", kid: "telegram" }).setIssuer(TELEGRAM).setAudience("4242")
    .setSubject(subject).setIssuedAt().setExpirationTime("1h").sign(signingKeys.privateKey);
  async function askInTelegramBrowser() {
    const start = await send("/telegram/browser-sign-in", "", {});
    return { ...await start.clone().json() as { clientId: string; nonce: string }, cookie: cookies(start) };
  }
  const answerInTelegramBrowser = (cookie: string, token: string, given?: string) =>
    send("/sign-in/social", cookie, { provider: "telegram", idToken: { token, nonce: given } });
  async function openPage(cookie: string) {
    pageHeaders = new Headers({ cookie });
    const { currentUser } = await import("@/lib/session");
    return currentUser();
  }
  /** Without the short-lived copy, the session is looked up in the database. */
  const withoutCachedSession = (cookie: string) =>
    cookie.split("; ").filter(value => !value.includes("session_data")).join("; ");

  it("keeps the same member when they come back with a new username", async () => {
    expect((await signIn()).location).toBe("/explore");
    const [first] = await members();
    expect(first.telegram_handle).toContain("first_name");

    username = "new_name";
    expect((await signIn()).location).toBe("/explore");
    const after = await members();
    expect(after).toHaveLength(1);
    expect(after[0].id).toBe(first.id);
    expect(after[0].telegram_handle).toContain("new_name");
  });

  it("recognises a member and signs them out without contacting Telegram", async () => {
    const { cookie } = await signIn();
    const [member] = await members();
    answers = false;
    contacts = 0;

    expect((await openPage(cookie))?.id).toBe(member.id);
    expect((await openPage(withoutCachedSession(cookie)))?.id).toBe(member.id);
    expect((await send("/sign-out", cookie, {})).status).toBe(200);
    expect(await sessions()).toHaveLength(0);
    expect(await openPage(withoutCachedSession(cookie))).toBeNull();
    expect(contacts).toBe(0);
  });

  it("remembers the latest visit, so an account in use is never deleted as unused", async () => {
    await signIn();
    const longAgo = () => db`UPDATE users SET last_seen_at = '2020-01-01T00:00:00Z'
      WHERE id = (SELECT user_id FROM accounts WHERE account_id = ${subject})`;
    const visited = async () => (await db`SELECT u.last_seen_at > now() - interval '1 minute' AS now
      FROM users u JOIN accounts a ON a.user_id = u.id WHERE a.account_id = ${subject}`)[0];
    await longAgo();
    const { cookie } = await signIn();
    expect(await visited()).toEqual({ now: true });
    // Someone who stays signed in counts too, once their session is renewed.
    await longAgo();
    await db`UPDATE sessions SET expires_at = now() + interval '1 day' WHERE user_id = (SELECT user_id FROM accounts WHERE account_id = ${subject})`;
    await openPage(withoutCachedSession(cookie));
    expect(await visited()).toEqual({ now: true });
  });

  it("refuses a sign-in that Telegram didn't sign", async () => {
    signingKeys = await generateKeyPair("RS256") as CryptoKeyPair;
    const { location, cookie } = await signIn();
    expect(location).toContain("error=");
    expect(cookie).not.toContain("session_token=ey");
    expect(await openPage(cookie)).toBeNull();
    expect(await members()).toHaveLength(0);
  });

  it("opens the same account from Telegram's own browser", async () => {
    await signIn();
    const [member] = await members();
    username = "new_name";
    const { clientId, nonce: code, cookie } = await askInTelegramBrowser();
    expect(clientId).toBe("4242");
    const response = await answerInTelegramBrowser(cookie, await telegramToken(code), code);
    expect(response.status).toBe(200);
    expect((await openPage(cookies(response)))?.id).toBe(member.id);
    const after = await members();
    expect(after).toHaveLength(1);
    expect(after[0].telegram_handle).toContain("new_name");
    expect(response.headers.getSetCookie().some(value => value.includes("telegram_browser_sign_in=;") && value.includes("Max-Age=0"))).toBe(true);
  });

  it("refuses a Telegram token from another attempt, without a code or not signed by Telegram", async () => {
    const first = await askInTelegramBrowser();
    const second = await askInTelegramBrowser();
    const token = await telegramToken(first.nonce);
    expect((await answerInTelegramBrowser("", token, first.nonce)).status).toBe(401);
    expect((await answerInTelegramBrowser(second.cookie, token, first.nonce)).status).toBe(401);
    expect((await answerInTelegramBrowser(second.cookie, token, second.nonce)).status).toBe(401);
    expect((await answerInTelegramBrowser(first.cookie, token)).status).toBe(401);
    signingKeys = await generateKeyPair("RS256") as CryptoKeyPair;
    expect((await answerInTelegramBrowser(first.cookie, await telegramToken(first.nonce), first.nonce)).status).toBe(401);
    expect(await members()).toHaveLength(0);
  });
});
