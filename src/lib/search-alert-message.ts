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
  matchedStay?: { dates: string; nights: number; total?: string; flexible: boolean };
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

const detailedLimit = 5;
const emailCompactLimit = 35;

export function searchAlertCopy(message: SearchAlertMessage) {
  const count = message.listings.length;
  const single = count === 1;
  const destination = message.listings[0]?.city;
  const place = destination && message.listings.every(item => item.city === destination) ? ` in ${destination}` : "";
  const subject = single ? `A home matching your search${place}` : "New homes matching your search";
  const headline = `${single ? "A home" : "New homes"} matching your search${place}.`;
  const telegramHeadline = single ? `A new home${place}.` : `${count} new homes${place}.`;
  const stay = message.listings[0]?.matchedStay;
  const intro = single && stay && !stay.flexible
    ? `Based on your Home Search for ${stay.dates}.`
    : single ? "This home fits your saved Home Search."
      : `${count} homes match your saved search criteria.`;
  const request = message.listings[0]?.requestId;
  const oneSearch = request !== undefined && message.listings.every(item => item.requestId === request);
  const anchor = oneSearch ? `search-alert-${request}` : "my-posts-search";
  const searchParam = oneSearch ? `&searchAlert=${request}` : "";
  const manage = siteUrl(`/my-listings?searchAlerts=manage${searchParam}#${anchor}`);
  return { subject, headline, telegramHeadline, intro, manage, optOut: message.stopUrl,
    all: oneSearch ? { url: siteUrl(`/explore?mine=${request}`), label: "View all matching homes" }
      : { url: manage, label: "View matching searches" } };
}

export function searchAlertListings(message: SearchAlertMessage) {
  return message.listings.slice(0, message.frequency === "instant" ? 1 : detailedLimit)
    .map(listing => {
      const stay = listing.matchedStay;
      const price = stay?.total ? `${stay.total} total` : listing.price;
      // A fixed-stay advertisement can repeat the quoted total and its dates.
      const advertisedTotal = listing.price?.split(" · ", 1)[0];
      const advertisedRate = stay?.total && advertisedTotal !== price ? listing.price : undefined;
      return {
        ...listing,
        title: `A home in ${listing.city}`,
        displayPrice: price,
        details: [
          `${listing.type} · ${listing.location}`,
          stay ? `${stay.dates} · ${stay.nights} ${stay.nights === 1 ? "night" : "nights"}` : `Availability: ${listing.dates}`,
          price,
          advertisedRate,
          !stay?.total ? listing.estimate : undefined,
          listing.qualification,
          listing.deposit,
        ].filter((line): line is string => Boolean(line)),
      };
    });
}

export function searchAlertEmailOverflow(message: SearchAlertMessage) {
  const count = Math.max(0, message.listings.length - detailedLimit);
  const items = message.listings.slice(detailedLimit, detailedLimit + emailCompactLimit).map(listing => ({
    ...listing, title: `A home in ${listing.city}`, summary: [listing.type, listing.matchedStay?.dates ?? compactDates(listing.dates), listing.matchedStay?.total ? `${listing.matchedStay.total} total` : listing.price].filter(Boolean).join(" · "),
  }));
  return { items, remaining: count - items.length, heading: `${count} more ${count === 1 ? "home" : "homes"}` };
}

export function searchAlertEmailAction(copy: ReturnType<typeof searchAlertCopy>) {
  return copy.all.label === "View all matching homes" ? "See all matching homes" : copy.all.label;
}

export const searchAlertClosing = "Questions? Just reply to this email.\nBorn in Berlin. At home in the world.";

export function searchAlertEmailText(message: SearchAlertMessage) {
  const copy = searchAlertCopy(message);
  const entries = searchAlertListings(message);
  const overflow = searchAlertEmailOverflow(message);
  return [copy.headline, copy.intro,
    ...entries.map(item => [item.title, ...item.details, `View home: ${item.url}`].join("\n")),
    ...(overflow.items.length ? [overflow.heading, ...overflow.items.map(item => `${item.title}
${item.summary}
${item.url}`)] : []),
    overflow.remaining > 0 ? `${overflow.remaining} more in your matching results.` : "",
    message.frequency === "digest" ? `${searchAlertEmailAction(copy)}: ${copy.all.url}` : "",
    `Manage Search Alerts: ${copy.manage}\nTurn off alerts: ${copy.optOut}`, searchAlertClosing,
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
