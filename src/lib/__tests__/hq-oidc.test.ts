import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { exchangeHqCode, hqAuthorizationParameters, hqOidcConfig, verifyHqIdentity } from "../hq-oidc";
import { adminLane } from "../hq-routing";

const config = { issuer: "https://staff.example", clientId: "simbacasa-hq", acr: "verified-mfa" };
const nonce = "browser-challenge";
let keys: Awaited<ReturnType<typeof generateKeyPair>>;

beforeAll(async () => { keys = await generateKeyPair("ES256"); });

function signed(overrides: Record<string, unknown> = {}) {
  const now = Math.floor(Date.now() / 1000);
  return new SignJWT({
    iss: config.issuer, aud: config.clientId, sub: "staff-subject", exp: now + 60,
    iat: now, auth_time: now, nonce, acr: config.acr, email: "Staff@Example.com", email_verified: true,
    ...overrides,
  }).setProtectedHeader({ alg: "ES256" }).sign(keys.privateKey);
}

describe("HQ staff identity", () => {
  it("accepts a signed, fresh MFA assertion and normalises the verified email", async () => {
    await expect(verifyHqIdentity(await signed(), async () => keys.publicKey, config, nonce))
      .resolves.toMatchObject({ subject: "staff-subject", email: "staff@example.com" });
  });

  it.each([
    { iss: "https://other.example" }, { aud: "member-app" }, { nonce: "another-browser" },
    { acr: undefined }, { acr: "password-only" }, { email_verified: false }, { auth_time: 1 },
    { auth_time: 4_000_000_000 }, { exp: 1 }, { aud: [config.clientId, "another-app"] },
    { azp: "another-app" },
  ])("rejects an invalid or insufficient assertion %j", async (claims) => {
    await expect(verifyHqIdentity(await signed(claims), async () => keys.publicKey, config, nonce)).rejects.toThrow();
  });

  it("rejects a signature made with an unrelated key", async () => {
    const other = await generateKeyPair("ES256");
    await expect(verifyHqIdentity(await signed(), async () => other.publicKey, config, nonce)).rejects.toThrow();
  });
});

describe("HQ host lanes", () => {
  const env = {
    BETTER_AUTH_URL: "https://simbacasa.com", HQ_ORIGIN: "https://hq.simbacasa.com", HQ_ACCESS_MODE: "oidc",
  };

  it("serves administration only on HQ, never on the member site", () => {
    expect(adminLane("simbacasa.com", { ...env, HQ_ACCESS_MODE: "off" })).toBeNull();
    expect(adminLane("hq.simbacasa.com", { ...env, HQ_ACCESS_MODE: "off" })).toBeNull();
    expect(adminLane("hq.simbacasa.com", env)?.kind).toBe("oidc");
    expect(adminLane("simbacasa.com", env)).toBeNull();
  });

  it("rejects unrecognised hosts and collisions with the member origin", () => {
    expect(adminLane("wrong.example", env)).toBeNull();
    expect(adminLane("hq.simbacasa.com", { BETTER_AUTH_URL: env.HQ_ORIGIN })).toBeNull();
    expect(adminLane("hq.simbacasa.com", { ...env, BETTER_AUTH_URL: env.HQ_ORIGIN })).toBeNull();
  });

  it("fails closed when the local HQ test hosts a misconfigured database", () => {
    const local = { HQ_SYNTHETIC_TEST: "true", BETTER_AUTH_URL: "http://127.0.0.1:4016",
      DATABASE_URL: "postgres://test@127.0.0.1:5437/simbacasa_hq_test" };
    expect(adminLane("127.0.0.1:4016", local)?.kind).toBe("local");
    expect(adminLane("127.0.0.1:4016", { ...local, NODE_ENV: "production" })).toBeNull();
    expect(adminLane("127.0.0.1:4016", { ...local, DATABASE_URL: "postgres://test@127.0.0.1/other" })).toBeNull();
  });
});

describe("HQ Google Workspace identity", () => {
  const google = { provider: "google", issuer: "https://accounts.google.com",
    clientId: "test.apps.googleusercontent.com", hostedDomain: "company.example" } as const;
  let googleKeys: Awaited<ReturnType<typeof generateKeyPair>>;

  beforeAll(async () => { googleKeys = await generateKeyPair("RS256", { extractable: true }); });

  function googleToken(overrides: Record<string, unknown> = {}) {
    const now = Math.floor(Date.now() / 1000);
    return new SignJWT({
      iss: google.issuer, aud: google.clientId, sub: "google-staff", exp: now + 60,
      iat: now, auth_time: now - 3600, nonce, email: "Staff@company.example", email_verified: true,
      hd: google.hostedDomain, amr: ["pwd", "hwk", "mfa"], ...overrides,
    }).setProtectedHeader({ alg: "RS256" }).sign(googleKeys.privateKey);
  }

  it("requests Google's documented security claims with pinned provider endpoints", () => {
    const settings = hqOidcConfig({
      NODE_ENV: "test", HQ_OIDC_PROVIDER: "google", HQ_OIDC_ISSUER: google.issuer,
      HQ_GOOGLE_HOSTED_DOMAIN: google.hostedDomain, HQ_OIDC_CLIENT_ID: google.clientId,
      HQ_OIDC_CLIENT_SECRET: "fixture", HQ_OIDC_TOKEN_URL: "https://unused.example",
    });
    expect(settings.tokenUrl).toBe("https://oauth2.googleapis.com/token");
    const parameters = hqAuthorizationParameters(settings);
    expect(JSON.parse(parameters.claims)).toEqual({ id_token: { amr: { essential: true }, auth_time: { essential: true } } });
    expect(parameters).not.toHaveProperty("max_age");
  });

  it("exchanges the code using the pinned Google endpoints and verifies the returned token", async () => {
    vi.stubEnv("HQ_OIDC_PROVIDER", "google");
    vi.stubEnv("HQ_OIDC_ISSUER", google.issuer);
    vi.stubEnv("HQ_GOOGLE_HOSTED_DOMAIN", google.hostedDomain);
    vi.stubEnv("HQ_OIDC_CLIENT_ID", google.clientId);
    vi.stubEnv("HQ_OIDC_CLIENT_SECRET", "fixture");
    const idToken = await googleToken();
    const publicJwk = await exportJWK(googleKeys.publicKey);
    const redirectUri = "https://hq.example/admin/login/callback";
    vi.stubGlobal("fetch", vi.fn(async (url: RequestInfo | URL, options?: RequestInit) => {
      if (String(url) === "https://oauth2.googleapis.com/token") {
        const parameters = options?.body as URLSearchParams;
        expect(parameters.get("code_verifier")).toBe("fixture-verifier");
        expect(parameters.get("client_id")).toBe(google.clientId);
        expect(parameters.get("client_secret")).toBe("fixture");
        expect(parameters.get("redirect_uri")).toBe(redirectUri);
        return Response.json({ id_token: idToken });
      }
      expect(String(url)).toBe("https://www.googleapis.com/oauth2/v3/certs");
      return Response.json({ keys: [publicJwk] });
    }));
    try {
      await expect(exchangeHqCode({ code: "fixture-code", verifier: "fixture-verifier", nonce, redirectUri }))
        .resolves.toMatchObject({ subject: "google-staff", email: "staff@company.example" });
    } finally {
      vi.unstubAllEnvs();
      vi.unstubAllGlobals();
    }
  });

  it("retains the original Google MFA timestamp on otherwise valid staff sign-in", async () => {
    const result = await verifyHqIdentity(await googleToken(), async () => googleKeys.publicKey, google, nonce);
    expect(result.subject).toBe("google-staff");
    expect(Date.now() - result.mfaAt.getTime()).toBeGreaterThanOrEqual(3600_000);
    expect(result.freshMfaAt).toEqual(result.mfaAt);
  });

  it("relies on the organisation's two-step policy when Google omits amr and auth_time", async () => {
    const result = await verifyHqIdentity(await googleToken({ amr: undefined, auth_time: undefined }),
      async () => googleKeys.publicKey, google, nonce);
    expect(result.subject).toBe("google-staff");
    expect(Math.abs(Date.now() - result.mfaAt.getTime())).toBeLessThan(60_000);
    expect(result.freshMfaAt).toBeNull();
  });

  it.each([
    { hd: undefined }, { hd: "another.example" }, { amr: ["pwd"] },
    { amr: ["hwk"] }, { amr: "mfa" }, { auth_time: 1 },
    { email_verified: false }, { iss: "https://other.example" }, { aud: "other-app" },
    { nonce: "another-browser" },
  ])("rejects Google tokens without the required evidence %j", async (claims) => {
    await expect(verifyHqIdentity(await googleToken(claims), async () => googleKeys.publicKey, google, nonce)).rejects.toThrow();
  });
});
