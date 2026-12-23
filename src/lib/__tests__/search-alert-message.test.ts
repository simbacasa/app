import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { searchAlertCopy, searchAlertTelegram, type SearchAlertListing, type SearchAlertMessage } from "../search-alert-message";
import { postCategoryColour } from "../post-category-colours";
import { renderTransactionalEmail } from "../transactional-email/render";

const home = {
  title: "An attic & garden <Berlin>", city: "Berlin", location: "Berlin · Kreuzberg", type: "Entire home",
  dates: "15 Feb – 30 Apr 2027", price: "€850 / month", estimate: "€350 for your requested 7-night stay",
  matchedStay: { dates: "17–24 May 2027", nights: 7, total: "€350", flexible: false },
  qualification: null, deposit: "Refundable deposit: €400", url: "https://simbacasa.com/listing/1",
  requestId: 7, cover: "https://simbacasa.com/api/shared-cover/1", illustrated: false,
} satisfies SearchAlertListing;
const stopUrl = "https://simbacasa.com/my-listings?searchAlerts=off&searchAlert=7#search-alert-7";
const instant = { frequency: "instant", firstName: "Anna", listings: [home] } satisfies SearchAlertMessage;
const email = (searchAlert: SearchAlertMessage) => renderTransactionalEmail({ scenario: "search-alert", locale: "en", searchAlert }, "");

beforeEach(() => vi.stubEnv("BETTER_AUTH_URL", "https://simbacasa.com"));
afterEach(() => vi.unstubAllEnvs());

describe("search alert communication", () => {
  it("uses the immediate subject and separates availability, advertised price, stay price and deposit", () => {
    const { subject, html, text } = email(instant);
    expect(subject).toBe("SimbaCasa 🦁 — A home matching your search in Berlin");
    expect(html).toContain("A home matching your search in Berlin.");
    expect(html).toContain("search-alert-berlin.png");
    expect(html).toContain(">View listing ›<");
    expect(html).toContain(`bgcolor="${postCategoryColour.offer}"`);
    expect(html).toContain("A home in Berlin");
    expect(html).not.toContain("An attic");
    expect(html).toContain("/api/shared-cover/1?illustration=1");
    expect(html).toContain("Born in Berlin");
    expect(text).toContain("Based on your Home Search for 17–24 May 2027.");
    expect(text).toContain("17–24 May 2027 · 7 nights\n€350 total\n€850 / month\nRefundable deposit: €400");
    expect(text).toContain(`Turn off alerts: ${stopUrl}`);
    expect(html).toContain(`href="${stopUrl.replaceAll("&", "&amp;")}"`);
  });

  it("keeps a multi-destination digest location-neutral and links to the member's saved searches", () => {
    const listings = [home, { ...home, city: "London", requestId: 8, title: "A London room", price: "£520 / week" }, home, home, home];
    const message = { ...instant, frequency: "digest", listings } as const;
    const { subject, html, text } = email(message);
    expect(subject).toBe("SimbaCasa 🦁 — New homes matching your search");
    expect(html).toContain("New homes matching your search.");
    expect(html).toContain('width="190"');
    expect(html).toContain('search-alert-noticeglobe.png');
    expect(html).toContain(">View matching searches<");
    expect(html).toContain(`bgcolor="${postCategoryColour.search}"`);
    expect(html).not.toContain(">View listing<");
    expect(text).toContain("View matching searches:");
    expect(searchAlertCopy({ ...message, listings: [home, home] }).all.url).toContain("/explore?mine=7");
  });

  it("sends a single Telegram photo for immediate and one-result daily alerts", () => {
    const noPhoto = { ...home, illustrated: true, dates: "From 1 March 2027 · Open-ended", estimate: undefined };
    const photo = searchAlertTelegram({ ...instant, listings: [noPhoto] });
    expect(photo?.method).toBe("sendPhoto");
    if (photo?.method !== "sendPhoto") throw new Error("Missing photo");
    expect(photo.params.caption).toContain("Illustrated for now. No photo yet.");
    expect(photo.params.caption).toContain("From 1 March 2027 · Open-ended");
    expect(photo.params.caption).not.toContain("7-night stay");
    expect(photo.params.reply_markup.inline_keyboard[0].map(button => button.text)).toEqual(["View listing", "Manage alerts"]);
    const daily = searchAlertTelegram({ ...instant, frequency: "digest" });
    expect(daily?.method).toBe("sendPhoto");
    if (daily?.method !== "sendPhoto") throw new Error("Missing digest");
    expect(daily.params.caption).toContain('href="https://simbacasa.com/listing/1"');
  });

  it("shows all twelve matches across five detailed entries and seven compact links", () => {
    const listings = Array.from({ length: 12 }, (_, index) => ({
      ...home, title: `Home ${index + 1}`, url: `https://simbacasa.com/listing/${index + 1}`,
    }));
    const message = { ...instant, frequency: "digest", listings } as const;
    const rendered = email(message);
    expect(rendered.subject).toBe("SimbaCasa 🦁 — New homes matching your search");
    expect(rendered.html.match(/width="190"/g)).toHaveLength(5);
    expect(rendered.html).toContain("7 more homes");
    expect(rendered.html).toContain('href="https://simbacasa.com/listing/12">A home in Berlin');
    const daily = searchAlertTelegram(message);
    if (daily?.method !== "sendMediaGroup") throw new Error("Missing album");
    expect(daily.params.media).toHaveLength(5);
    expect(daily.params.media[0].caption).toContain("12 new homes");
    expect(daily.params.media[4].caption).toContain("/listing/5");
    expect(daily.followup.text).toContain("/listing/12");
    expect(daily.followup.disable_notification).toBe(true);
  });
});
