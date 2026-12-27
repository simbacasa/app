import { afterEach, beforeEach, expect, it, vi } from "vitest";

const sent: unknown[] = [];
vi.mock("../sentry-browser", () => ({ startBrowserReports: () => (error: unknown) => { sent.push(error); } }));

beforeEach(() => { vi.resetModules(); sent.length = 0; vi.stubGlobal("window", new EventTarget()); });
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

it("keeps errors from before Sentry has loaded, and sends each once", async () => {
  vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", "https://public@example.test/1");
  const { reportBrowserError, startReports } = await import("../browser-reports");
  const started = startReports("https://public@example.test/1");
  window.dispatchEvent(Object.assign(new Event("error"), { error: "early" }));
  window.dispatchEvent(Object.assign(new Event("unhandledrejection"), { reason: "early promise" }));
  reportBrowserError("early screen");
  await started;
  expect(sent).toEqual(["early", "early promise", "early screen"]);
  // From here Sentry listens itself.
  window.dispatchEvent(Object.assign(new Event("error"), { error: "late" }));
  reportBrowserError("late screen");
  expect(sent).toEqual(["early", "early promise", "early screen", "late screen"]);
});

it("does nothing without the setting", async () => {
  vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", "");
  const { reportBrowserError } = await import("../browser-reports");
  reportBrowserError("ignored");
  expect(sent).toEqual([]);
});
