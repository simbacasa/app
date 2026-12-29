import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as requestConfirmation } from "@/app/api/account-email/route";
import { POST as askForInvitation } from "@/app/api/shared-invitations/route";
import { passesBotCheck } from "@/lib/bot-check";

vi.mock("@/lib/report-error", () => ({ reportError: vi.fn() }));
vi.mock("@/lib/session", async original => ({ ...await original<typeof import("@/lib/session")>(), requireUser: async () => ({ id: "u_test" }) }));

const answer = (body: object) => vi.fn(async (...sent: [string, RequestInit]) => { void sent; return Response.json(body); });

describe("bot check", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_TURNSTILE_SITE_KEY", "site");
    vi.stubEnv("TURNSTILE_SECRET_KEY", "secret");
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

  it("is off unless both keys are set", async () => {
    const fetch = answer({ success: false });
    vi.stubGlobal("fetch", fetch);
    vi.stubEnv("TURNSTILE_SECRET_KEY", "");
    expect(await passesBotCheck(undefined)).toBe(true);
    vi.stubEnv("TURNSTILE_SECRET_KEY", "secret");
    vi.stubEnv("NEXT_PUBLIC_TURNSTILE_SITE_KEY", "");
    expect(await passesBotCheck(undefined)).toBe(true);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("refuses a missing token without asking Cloudflare", async () => {
    const fetch = answer({ success: true });
    vi.stubGlobal("fetch", fetch);
    for (const token of [undefined, null, "", 5, "x".repeat(2049)]) expect(await passesBotCheck(token)).toBe(false);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("accepts a good token and refuses a wrong or used one", async () => {
    const good = answer({ success: true });
    vi.stubGlobal("fetch", good);
    expect(await passesBotCheck("token")).toBe(true);
    expect(JSON.parse(good.mock.calls[0][1].body as string)).toEqual({ secret: "secret", response: "token" });
    for (const reason of ["invalid-input-response", "timeout-or-duplicate"]) {
      vi.stubGlobal("fetch", answer({ success: false, "error-codes": [reason] }));
      expect(await passesBotCheck("token")).toBe(false);
    }
  });

  it("lets people through when Cloudflare or our key is the problem", async () => {
    vi.stubGlobal("fetch", answer({ success: false, "error-codes": ["invalid-input-secret"] }));
    expect(await passesBotCheck("token")).toBe(true);
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("offline"); }));
    expect(await passesBotCheck("token")).toBe(true);
  });

  it("stops a confirmation email and an invitation request before anything is saved or sent", async () => {
    vi.stubEnv("BETTER_AUTH_URL", "http://localhost");
    const post = (body: object) => new Request("http://localhost/api", { method: "POST",
      headers: { origin: "http://localhost", "content-type": "application/json" }, body: JSON.stringify(body) });
    const confirmation = await requestConfirmation(post({ email: "robin@example.test" }));
    expect([confirmation.status, await confirmation.json()]).toEqual([403, { code: "bot-check" }]);
    const invitation = await askForInvitation(post({ kind: "offer", postId: 1, firstName: "Robin", email: "robin@example.test", note: "Hello" }));
    expect(invitation.status).toBe(403);
  });
});
