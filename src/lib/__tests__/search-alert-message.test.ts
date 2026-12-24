import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { searchAlertCopy, searchAlertTelegram, type SearchAlertListing, type SearchAlertMessage } from "../search-alert-message";
import { postCategoryColour } from "../post-category-colours";
import { renderTransactionalEmail } from "../transactional-email/render";

const home = {
  title: "An attic & garden <Berlin>", city: "Berlin", location: "Berlin · Kreuzberg", type: "Entire home",
  dates: "15 Feb – 30 Apr 2027", price: "€850 / month", estimate: "€350 for your requested 7-night stay",
  matchedStay: { dates: "17–24 May 2027", nights: 7, total: "€350", flexible: false },
  qualification: null, deposit: "Refundable deposit: €400", url: "https://simbacasa.com/listing/1",
  requestId: 7,
} satisfies SearchAlertListing;
const stopUrl = "https://simbacasa.com/search-alerts/stop?token=1.test";
const instant = { frequency: "instant", stopUrl, firstName: "Anna", listings: [home] } satisfies SearchAlertMessage;
const email = (searchAlert: SearchAlertMessage) => renderTransactionalEmail({ scenario: "search-alert", locale: "en", searchAlert }, "");

beforeEach(() => vi.stubEnv("BETTER_AUTH_URL", "https://simbacasa.com"));
afterEach(() => vi.unstubAllEnvs());

describe("search alert communication", () => {
  it("uses the immediate subject and separates availability, advertised price, stay price and deposit", () => {
    const { subject, html, text } = email(instant);
    expect(subject).toBe("A home matching your search in Berlin");
    expect(html).toContain("A home matching your search in Berlin.");
    expect(html).toContain("search-alert-berlin.png");
    expect(html).toContain(">View listing ›<");
    expect(html).toContain(`bgcolor="${postCategoryColour.offer}"`);
    expect(html).toContain("A home in Berlin");
    expect(html).not.toContain("An attic");
    // Home photos and drawings stay out: a message outlives the post.
    expect(html).not.toMatch(/shared-cover|api\/sharing|illustrations\//);
    expect(html).toContain("Born in Berlin");
    expect(text).toContain("Based on your Home Search for 17–24 May 2027.");
    expect(text).toContain("17–24 May 2027 · 7 nights\n€350 total\n€850 / month\nRefundable deposit: €400");
    expect(text).toContain(`Turn off alerts: ${stopUrl}`);
    expect(html).toContain(`href="${stopUrl}"`);
  });

  it.each(["instant", "digest"] as const)("shows a fixed price once in the %s email", frequency => {
    const fixed = { ...home, price: "€96 total · 17 May to 25 May 2027",
      matchedStay: { dates: "17 May to 25 May 2027", nights: 8, total: "€96", flexible: false } };
    const { html, text } = email({ ...instant, frequency, listings: [fixed] });
    for (const body of [html, text]) {
      expect(body.match(/€96 total/g)).toHaveLength(1);
      expect(body).toContain("17 May to 25 May 2027 · 8 nights");
      expect(body).toContain(fixed.url);
    }
  });

  it("keeps a multi-destination digest location-neutral and links to the member's saved searches", () => {
    const listings = [home, { ...home, city: "London", requestId: 8, title: "A London room", price: "£520 / week" }, home, home, home];
    const message = { ...instant, frequency: "digest", listings } as const;
    const { subject, html, text } = email(message);
    expect(subject).toBe("New homes matching your search");
    expect(html).toContain("New homes matching your search.");
    expect(html).toContain('search-alert-noticeglobe.png');
    expect(html).toContain(">View matching searches<");
    expect(html).toContain(`bgcolor="${postCategoryColour.search}"`);
    expect(html).not.toContain(">View listing<");
    expect(text).toContain("View matching searches:");
    expect(searchAlertCopy({ ...message, listings: [home, home] }).all.url).toContain("/explore?mine=7");
  });

  it("sends Telegram alerts as text, without a photo or link preview", () => {
    const message = searchAlertTelegram({ ...instant, listings: [{ ...home, dates: "From 1 March 2027 · Open-ended", estimate: undefined }] })!;
    expect(message).not.toHaveProperty("photo");
    expect(message.link_preview_options).toEqual({ is_disabled: true });
    expect(message.text).toContain("From 1 March 2027 · Open-ended");
    expect(message.text).not.toContain("7-night stay");
    expect(message.reply_markup.inline_keyboard.flat().map(button => button.text)).toEqual(["View listing", "Manage alerts", "Turn off alerts"]);
    expect(message.reply_markup.inline_keyboard[1][1].url).toBe(stopUrl);
  });

  it("lists twelve matches in both channels and stays within Telegram's message limit", () => {
    const listings = Array.from({ length: 12 }, (_, index) => ({
      ...home, title: `Home ${index + 1}`, url: `https://simbacasa.com/listing/${index + 1}`,
    }));
    const message = { ...instant, frequency: "digest", listings } as const;
    const rendered = email(message);
    expect(rendered.subject).toBe("New homes matching your search");
    expect(rendered.html).toContain("7 more homes");
    expect(rendered.html).toContain('href="https://simbacasa.com/listing/12">A home in Berlin');
    const daily = searchAlertTelegram(message)!;
    expect(daily.text).toContain("12 new homes");
    expect(daily.text).toContain("/listing/12");
    const long = searchAlertTelegram({ ...message, listings: Array.from({ length: 40 }, () => ({ ...home, title: "Long title ".repeat(20) })) })!;
    expect(long.text.length).toBeLessThanOrEqual(4096);
    expect(long.text).toMatch(/\d+ more in your matching results/);
  });
});
