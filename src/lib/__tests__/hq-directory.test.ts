import { afterEach, describe, expect, it, vi } from "vitest";
import { hasTwoStepVerification } from "../hq-directory";

const env = {
  HQ_GOOGLE_WIF_PROVIDER: "projects/1/locations/global/workloadIdentityPools/vercel/providers/vercel",
  HQ_GOOGLE_DIRECTORY_ACCOUNT: "reader@project.iam.gserviceaccount.com",
};
const vercelToken = async () => "vercel-identity";
afterEach(() => vi.unstubAllGlobals());

function fakeGoogle(user: unknown, status = 200) {
  const calls: string[] = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    calls.push(String(url));
    const auth = (init?.headers as Record<string, string>)?.authorization;
    if (String(url) === "https://sts.googleapis.com/v1/token") {
      const body = JSON.parse(String(init?.body));
      expect(body.subjectToken).toBe("vercel-identity");
      expect(body.audience).toBe(`//iam.googleapis.com/${env.HQ_GOOGLE_WIF_PROVIDER}`);
      return Response.json({ access_token: "federated" });
    }
    if (String(url).includes("generateAccessToken")) {
      expect(auth).toBe("Bearer federated");
      expect(JSON.parse(String(init?.body)).scope).toEqual(["https://www.googleapis.com/auth/admin.directory.user.readonly"]);
      return Response.json({ accessToken: "reader" });
    }
    expect(auth).toBe("Bearer reader");
    return Response.json(user, { status });
  }));
  return calls;
}

describe("HQ asks Google whether staff have two-step verification", () => {
  it("lets in someone with two-step verification on, using Vercel's identity and no stored key", async () => {
    const calls = fakeGoogle({ isEnrolledIn2Sv: true });
    expect(await hasTwoStepVerification("1234", env, vercelToken)).toBe(true);
    expect(calls[1]).toContain("reader%40project.iam.gserviceaccount.com:generateAccessToken");
    expect(calls[2]).toContain("/admin/directory/v1/users/1234?");
  });

  it.each([
    [{ isEnrolledIn2Sv: false }],
    [{}],
    [{ isEnrolledIn2Sv: true, suspended: true }],
  ])("refuses %j", async (user) => {
    fakeGoogle(user);
    expect(await hasTwoStepVerification("1234", env, vercelToken)).toBe(false);
  });

  it("fails closed when Google, Vercel's identity or the settings are unavailable", async () => {
    fakeGoogle({ error: "forbidden" }, 403);
    await expect(hasTwoStepVerification("1234", env, vercelToken)).rejects.toThrow();
    await expect(hasTwoStepVerification("1234", env, async () => { throw new Error("no identity"); })).rejects.toThrow();
    await expect(hasTwoStepVerification("1234", {}, vercelToken)).rejects.toThrow();
  });
});
