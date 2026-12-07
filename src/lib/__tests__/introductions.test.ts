import { describe, it, expect } from "vitest";
import { callbackData, parseCallbackData, parseShareLink, shareFromInput, describeShare } from "../introductions";

describe("introductions: pure parts", () => {
  it("round-trips button data and rejects anything else", () => {
    expect(parseCallbackData(callbackData(42, "decline"))).toEqual({ introId: 42, action: "decline" });
    expect(parseCallbackData(callbackData(7, "accept_username"))).toEqual({ introId: 7, action: "accept_username" });
    expect(parseCallbackData("intro:1:x")).toBeNull();
    expect(parseCallbackData("intro:1:d; drop table")).toBeNull();
  });

  it("only accepts temporary Telegram contact links, never phone numbers or other sites", () => {
    expect(parseShareLink("https://t.me/contact/AbCdEf123456")).toBe("https://t.me/contact/AbCdEf123456");
    expect(parseShareLink("tg://contact?token=AbCdEf123456")).toBe("tg://contact?token=AbCdEf123456");
    for (const bad of ["+49 170 1234567", "https://evil.example/contact/AbCdEf123456", "https://t.me/someone",
      "javascript:alert(1)", "https://t.me/contact/<b>"]) expect(parseShareLink(bad)).toBeNull();
  });

  it("doesn't require a username: a member without one shares a link", () => {
    expect(shareFromInput({ kind: "username" }, { telegramHandle: null })).toHaveProperty("error");
    expect(shareFromInput({ kind: "link", url: "https://t.me/contact/AbCdEf123456" }, { telegramHandle: null }))
      .toEqual({ kind: "link", url: "https://t.me/contact/AbCdEf123456" });
  });

  it("describes only what was chosen, escaped", () => {
    expect(describeShare({ kind: "username" }, { telegramHandle: "@cleo_k", name: "Cleo <3" }))
      .toBe("Cleo &lt;3: @cleo_k (https://t.me/cleo_k)");
  });
});
