import { expect, it, vi } from "vitest";
import { POST } from "@/app/api/shared-invitations/verify/route";

const verify = vi.hoisted(() => vi.fn(async (_token: string) => "request-1"));
const announce = vi.hoisted(() => vi.fn());
vi.mock("@/lib/shared-invitation-requests", () => ({ verifySharedInvitation: verify, announceSharedInvitation: announce }));
vi.mock("next/server", async original => ({ ...await original<object>(), after: (run: () => unknown) => run() }));

it("accepts a no-referrer same-origin form and rejects a cross-site form", async () => {
  const url = "http://localhost:4002/api/shared-invitations/verify";
  const request = (site: string) => new Request(url, {
    method: "POST",
    headers: { origin: "null", "sec-fetch-site": site },
    body: new URLSearchParams({ token: "a".repeat(43) }),
  });
  const denied = await POST(request("cross-site"));
  expect(denied.status).toBe(403);
  expect(verify).not.toHaveBeenCalled();
  const accepted = await POST(request("same-origin"));
  expect(accepted.status).toBe(303);
  expect(new URL(accepted.headers.get("location")!).pathname).toBe("/share/verify");
  expect(accepted.headers.get("location")).toContain("result=sent");
  expect(verify).toHaveBeenCalledTimes(1);
  expect(announce).toHaveBeenCalledExactlyOnceWith("request-1");
});
