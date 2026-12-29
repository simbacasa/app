import { describe, expect, it } from "vitest";
import { searchAlertIssue } from "@/components/search-alert-settings";

const all = { membership: true, email: true, telegram: true };

describe("what is missing in the search alert settings", () => {
  it("accepts a finished choice, or alerts switched off", () => {
    expect(searchAlertIssue({ mode: "off", transport: null }, all)).toBeNull();
    expect(searchAlertIssue({ mode: "instant", transport: "telegram" }, all)).toBeNull();
    expect(searchAlertIssue({ mode: "daily", transport: "both" }, all)).toBeNull();
  });

  it("asks only for the part that is missing", () => {
    expect(searchAlertIssue({ mode: "instant", transport: null }, all))
      .toEqual({ part: "channels", message: "Choose where to get your search alerts: email or Telegram." });
    expect(searchAlertIssue({ mode: null, transport: "email" }, all))
      .toEqual({ part: "frequency", message: "Choose how often you’d like your search alerts." });
    expect(searchAlertIssue({ mode: null, transport: null }, all)?.part).toBe("frequency");
  });

  it("names a channel only when the member can use it", () => {
    expect(searchAlertIssue({ mode: "daily", transport: null }, { ...all, telegram: false })?.message).toContain("connect Telegram");
    expect(searchAlertIssue({ mode: "daily", transport: null }, { ...all, email: false })?.message).not.toContain("mail");
    expect(searchAlertIssue({ mode: "daily", transport: "both" }, { ...all, telegram: false })?.message).toContain("Telegram");
    expect(searchAlertIssue({ mode: "daily", transport: "email" }, { ...all, email: false })?.message).toContain("Verify");
  });
});
