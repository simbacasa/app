import type { ErrorEvent } from "@sentry/nextjs";
import { expect, it } from "vitest";
import { browserKind, reportEnvironment, safeEvent, safeMessage, safePath } from "../error-report-privacy";

it.each([
  ["/listing/482/edit?from=mail", "/listing/[id]/edit"],
  ["/join/simba-friends", "/join/[id]"],
  ["/members/maria", "/members/[id]"],
  ["/share/offer/482", "/share/[id]/[id]"],
  ["/account-email/confirm?token=secret", "/account-email/confirm"],
  ["/something/a8f3e1c2", "/something/[id]"],
  ["/explore#berlin", "/explore"],
])("hides what identifies someone in %s", (path, safe) => expect(safePath(path)).toBe(safe));

it.each([
  ["Failed query: insert into \"users\" (\"name\") values ($1)\nparams: Maria Muster,maria@example.com", "Failed query: insert into \"users\" (\"name\") values ($1)"],
  ["No mail for maria.muster@example.com today", "No mail for [email] today"],
  ["invalid input syntax for type integer: \"Hello, I am Maria\"", "invalid input syntax for type integer: \"[value]\""],
  ["Unexpected token 'H', \"Hello, my \"... is not valid JSON", "Unexpected token '[value]', \"[value]\"... is not valid JSON"],
  ["invalid input value for enum city: \"maria\"", "invalid input value for enum city: \"[value]\""],
  ["duplicate key value violates unique constraint \"users_invite_code_key\"", "duplicate key value violates unique constraint \"users_invite_code_key\""],
  ["Call +49 176 1234567 now", "Call [number] now"],
  ["Blocked by @maria_b", "Blocked by [username]"],
  ["fetch https://api.telegram.org/bot123:ABC/sendMessage failed", "fetch https://api.telegram.org/[address] failed"],
  ["Could not delete photo listing/9f8e7d6c5b4a39281706.jpg: 503", "Could not delete photo listing/[id].jpg: 503"],
  ["Artwork provider returned HTTP 503.", "Artwork provider returned HTTP 503."],
])("keeps the fault and drops the personal part", (message, safe) => expect(safeMessage(message)).toBe(safe));

it("sends nothing about the person, wherever Sentry puts it", () => {
  const secret = "maria@example.com";
  const sent = JSON.stringify(safeEvent({
    type: undefined, event_id: "e1", level: "error", server_name: secret, message: `Oops ${secret}`,
    user: { id: secret, email: secret, ip_address: "203.0.113.7" },
    request: { url: `https://simbacasa.com/members/maria?email=${secret}`, headers: { cookie: secret }, cookies: { a: secret }, data: secret, query_string: secret },
    breadcrumbs: [{ message: secret }], extra: { arguments: [secret] }, tags: { where: "Contact form", other: secret },
    contexts: { nextjs: { request_path: `/members/maria?email=${secret}`, router_path: "/members/[id]", route_type: "render" }, app: { note: secret }, culture: { timezone: "Europe/Berlin" } },
    exception: { values: [{ type: "Error", value: `Failed for ${secret}`, mechanism: { type: "generic", data: { secret } },
      stacktrace: { frames: [{ filename: "https://simbacasa.com/join/maria", function: "save", lineno: 3, vars: { secret } }] } }] },
    futureField: secret,
  } as unknown as ErrorEvent));
  expect(sent).not.toMatch(/maria|203\.0\.113|Europe/);
  expect(sent).toContain("/members/[id]");
  expect(sent).toContain("Contact form");
  expect(sent).toContain('"infer_ip":"never"');
});

it("drops lines of a message that were misread as code", () => {
  const frames = [
    { filename: "params: Maria Muster", function: "?", lineno: 1 }, { filename: "<= CURRENT_TIMESTAMP", function: "?" },
    { filename: "app:///_next/server/chunks/a.js", function: "async Object.save", lineno: 4 }, { filename: "/work/a.js", function: "Hello, I am Maria", lineno: 4 },
  ];
  const sent = safeEvent({ type: undefined, exception: { values: [{ type: "Error", value: "x", stacktrace: { frames } }] } });
  expect(sent.exception?.values?.[0].stacktrace?.frames?.map((frame) => frame.function)).toEqual(["async Object.save"]);
});

it("names the browser without its full description", () => {
  expect(browserKind("Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 Version/18.5 Mobile/15E148 Safari/604.1")).toBe("Safari on iOS");
  expect(browserKind("Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 Chrome/140.0.0.0 Safari/537.36")).toBe("Chrome on Windows");
});

it("says where it happened", () => {
  expect(["production", "preview", undefined].map(reportEnvironment)).toEqual(["production", "staging", "development"]);
});
