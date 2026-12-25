import { describe, expect, it } from "vitest";
import { telegramPostContactUrl } from "../contact-copy";

const chatUrl = "https://t.me/fixture";
const offerUrl = "https://staging.simbacasa.com/listing/34";

describe("Telegram post contact drafts", () => {
  it("encodes spaces, punctuation and the listing link for an offer", () => {
    const url = new URL(telegramPostContactUrl({
      chatUrl, kind: "offer", recipientName: "  Zoë+Anne Example ", postUrl: offerUrl, locale: "en",
    }));
    expect(url.origin + url.pathname).toBe(chatUrl);
    expect(url.search).toContain("Hey%20Zo%C3%AB%2BAnne!%20");
    expect(url.search).toContain("%3F%0Ahttps%3A");
    expect(url.search).not.toContain("+");
    expect(url.searchParams.get("text")).toBe(
      `Hey Zoë+Anne! I came across your home on SimbaCasa and would love to hear more about it. Is it still available?\n${offerUrl}`,
    );
  });

  it("uses the search link and a fallback greeting when the name is blank", () => {
    const postUrl = "https://staging.simbacasa.com/requests/6";
    const url = new URL(telegramPostContactUrl({
      chatUrl, kind: "search", recipientName: " ", postUrl, locale: "en",
    }));
    expect(url.searchParams.get("text")).toBe(
      `Hey! I came across your search on SimbaCasa and might have a place for you. Are you still looking?\n${postUrl}`,
    );
  });

  it("preserves the German edition and encodes German characters", () => {
    const url = telegramPostContactUrl({
      chatUrl, kind: "offer", recipientName: "Jörg", postUrl: offerUrl, locale: "de",
    });
    expect(url).toContain("J%C3%B6rg");
    expect(new URL(url).searchParams.get("text")).toContain("Ist es noch verfügbar?");
  });
});
