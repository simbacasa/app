import { afterEach, expect, it, vi } from "vitest";
import { readDiditDecisionStatus } from "../didit-sandbox";

const config = {
  mode: "sandbox" as const, applicationId: crypto.randomUUID(), workflowId: crypto.randomUUID(),
  apiKey: "sandbox-fixture", webhookSecret: "fixture", testers: new Set<string>(),
};
const attempt = { providerApplicationId: config.applicationId, sessionRef: crypto.randomUUID() };

afterEach(() => vi.unstubAllGlobals());

it("returns only the state of the exact scoped session", async () => {
  const request = vi.fn().mockResolvedValue(Response.json({
    session_id: attempt.sessionRef, session_kind: "user", status: "In Progress", evidence: "never returned",
  }));
  vi.stubGlobal("fetch", request);
  expect(await readDiditDecisionStatus(attempt, config)).toBe("In Progress");
  expect(request).toHaveBeenCalledWith(
    `https://verification.didit.me/v3/session/${attempt.sessionRef}/decision/`,
    expect.objectContaining({ redirect: "error", cache: "no-store" }),
  );
});

it("rejects mismatched application scope and session responses", async () => {
  const request = vi.fn().mockResolvedValue(Response.json({
    session_id: crypto.randomUUID(), session_kind: "user", status: "Approved",
  }));
  vi.stubGlobal("fetch", request);
  expect(await readDiditDecisionStatus({ ...attempt, providerApplicationId: crypto.randomUUID() }, config)).toBeNull();
  expect(request).not.toHaveBeenCalled();
  expect(await readDiditDecisionStatus(attempt, config)).toBeNull();
});
