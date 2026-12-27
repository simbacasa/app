import { afterEach, expect, it, vi } from "vitest";
import { PostLimitError } from "../post-limits";
import { reportError, setErrorReporter } from "../report-error";
import { authErrorResponse, UnauthorizedError } from "../session";

afterEach(() => setErrorReporter(() => {}));

it("reports a fault that a route answers with a plain message", () => {
  const reporter = vi.fn();
  setErrorReporter(reporter);
  const fault = new Error("connection lost");
  expect(authErrorResponse(fault)).toBeNull();
  expect(reporter).toHaveBeenCalledExactlyOnceWith(fault, undefined);
});

it("doesn't report what we tell people on purpose", () => {
  const reporter = vi.fn();
  setErrorReporter(reporter);
  expect(authErrorResponse(new UnauthorizedError())?.status).toBe(401);
  expect(authErrorResponse(new PostLimitError("offer"))).toBeNull();
  expect(reporter).not.toHaveBeenCalled();
});

it("never breaks the request it reports on", () => {
  setErrorReporter(() => { throw new Error("Sentry is down"); });
  expect(() => reportError(new Error("fault"), "Contact form")).not.toThrow();
});
