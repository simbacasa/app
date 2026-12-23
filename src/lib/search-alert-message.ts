import { escapeHtml, siteUrl } from "./message-links";

export type SearchAlertListing = {
  title: string;
  city: string;
  country?: string;
  location: string;
  type: string;
  dates: string;
  price: string | null;
  estimate?: string;
  qualification: string | null;
  deposit: string | null;
  url: string;
  requestId: number;
};

/** Text only: a message stays in inboxes and can be forwarded after a home is taken down, so it never carries its photo. */
export type SearchAlertMessage = {
  /** Turns alerts off without signing in. */
  stopUrl: string;
  frequency: "instant" | "digest";
  firstName: string | null;
  listings: readonly SearchAlertListing[];
};

const smallNumbers = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight"];
const detailedLimit = 5;
const emailCompactLimit = 35;

export function searchAlertCopy(message: SearchAlertMessage) {
  const count = message.listings.length;
  const single = count === 1;
  const destination = message.listings[0]?.city;
  const place = destination && message.listings.every(item => item.city === destination) ? ` in ${destination}` : "";
  const number = smallNumbers[count] ?? String(count);
  const subject = single ? `A new home matching your search${place}` : `${count} new homes matching your search${place}`;
  const headline = single ? `A new home${place}.` : `New homes${place}.`;
  const telegramHeadline = single ? headline : `${count} new homes${place}.`;
  const intro = message.frequency === "instant"
    ? "A new home has been shared that matches your search criteria."
    : single ? "One new home matching your search criteria has been shared since your last update."
      : `${number[0].toUpperCase()}${number.slice(1)} new homes matching your search criteria have been shared since your last update.`;
  const greeting = message.firstName ? `Hi ${message.firstName},` : "Hi there,";
  const request = message.listings[0]?.requestId;
  const oneSearch = request !== undefined && message.listings.every(item => item.requestId === request);
  const anchor = oneSearch ? `search-alert-${request}` : "my-posts-search";
  const searchParam = oneSearch ? `&searchAlert=${request}` : "";
  const manage = siteUrl(`/my-listings?searchAlerts=manage${searchParam}#${anchor}`);
  return { subject, headline, telegramHeadline, intro, greeting, manage, optOut: message.stopUrl,
    all: oneSearch ? { url: siteUrl(`/explore?mine=${request}`), label: "View all matching homes" }
      : { url: manage, label: "View matching searches" } };
}

function propertyDetails(listing: SearchAlertListing) {
  return [
    `${listing.location} · ${listing.type}`,
    `Availability: ${listing.dates}`,
    listing.price,
    listing.estimate,
    listing.qualification,
    listing.deposit,
  ].filter((line): line is string => Boolean(line));
}

export function searchAlertListings(message: SearchAlertMessage) {
  return message.listings.slice(0, message.frequency === "instant" ? 1 : detailedLimit)
    .map(listing => ({ ...listing, details: propertyDetails(listing) }));
}

export function searchAlertEmailOverflow(message: SearchAlertMessage) {
  const count = Math.max(0, message.listings.length - detailedLimit);
  const items = message.listings.slice(detailedLimit, detailedLimit + emailCompactLimit).map(listing => ({
    ...listing, summary: [listing.location, compactDates(listing.dates), listing.price].filter(Boolean).join(" · "),
  }));
  return { items, remaining: count - items.length, heading: `${count} more ${count === 1 ? "home" : "homes"}` };
}

export function searchAlertEmailAction(copy: ReturnType<typeof searchAlertCopy>) {
  return copy.all.label === "View all matching homes" ? "See all matching homes" : copy.all.label;
}

export const searchAlertClosing = "See you around,\nSimbaCasa";

export function searchAlertEmailText(message: SearchAlertMessage) {
  const copy = searchAlertCopy(message);
  const entries = searchAlertListings(message);
  const overflow = searchAlertEmailOverflow(message);
  return [copy.headline, copy.greeting, copy.intro,
    ...entries.map(item => [item.title, ...item.details, `View home: ${item.url}`].join("\n")),
    ...(overflow.items.length ? [overflow.heading, ...overflow.items.map(item => `${item.title}
${item.summary}
${item.url}`)] : []),
    overflow.remaining > 0 ? `${overflow.remaining} more in your matching results.` : "",
    message.frequency === "digest" ? `${searchAlertEmailAction(copy)}: ${copy.all.url}` : "",
    searchAlertClosing, `Manage search alerts: ${copy.manage}\nTurn off alerts: ${copy.optOut}`,
  ].filter(Boolean).join("\n\n");
}

function compactDates(dates: string) {
  const ranges = dates.split(" · ");
  if (ranges.length <= 2 || ranges.includes("Open-ended")) return dates;
  return `${ranges.slice(0, 2).join(" · ")} · +${ranges.length - 2} more`;
}

/** One text message. The link preview is off because it would fetch and keep the home's picture. */
export function searchAlertTelegram(message: SearchAlertMessage) {
  const copy = searchAlertCopy(message);
  const [first] = message.listings;
  if (!first) return null;
  const single = message.listings.length === 1;
  const settings = [{ text: "Manage alerts", url: copy.manage }, { text: "Turn off alerts", url: copy.optOut }];
  const entry = (item: SearchAlertListing) => [
    `<b>${escapeHtml(shorten(item.title, 140))}</b>`,
    ...[`📍 ${shorten(item.location, 160)} · ${item.type}`, `📅 ${compactDates(item.dates)}`, item.price, item.estimate, item.qualification, item.deposit]
      .filter((line): line is string => Boolean(line)).map(escapeHtml),
    ...(single ? [] : [`<a href="${escapeHtml(item.url)}">View listing</a>`]),
  ].join("\n");
  const entries: string[] = [];
  let length = 0;
  for (const item of message.listings) {
    const text = entry(item);
    // Telegram allows 4,096 characters a message.
    if (entries.length && length + text.length + 2 > 3650) break;
    entries.push(text);
    length += text.length + 2;
  }
  const hidden = message.listings.length - entries.length;
  return {
    text: [`<b>${escapeHtml(copy.telegramHeadline)}</b>`, ...entries, hidden ? `${hidden} more in your matching results.` : "",
      single ? "Matches your saved search criteria." : ""].filter(Boolean).join("\n\n"),
    parse_mode: "HTML", link_preview_options: { is_disabled: true },
    reply_markup: { inline_keyboard: [[single ? { text: "View listing", url: first.url } : { text: copy.all.label, url: copy.all.url }], settings] },
  };
}

function shorten(value: string, limit: number) {
  return value.length > limit ? `${value.slice(0, limit - 1)}…` : value;
}
