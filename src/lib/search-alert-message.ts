import { illustratedOfferLabel } from "./sharing-illustration";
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
  cover: string;
  illustrated: boolean;
  requestId: number;
};

export type SearchAlertMessage = {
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
  const optOut = siteUrl(`/my-listings?searchAlerts=off${searchParam}#${anchor}`);
  return { subject, headline, telegramHeadline, intro, manage, optOut,
    all: oneSearch ? { url: siteUrl(`/explore?mine=${request}`), label: "View all matching homes" }
      : { url: manage, label: "View matching searches" } };
}

export function searchAlertListings(message: SearchAlertMessage) {
  return message.listings.slice(0, message.frequency === "instant" ? 1 : detailedLimit)
    .map(listing => {
      const stay = listing.matchedStay;
      const price = stay?.total ? `${stay.total} total` : listing.price;
      return {
        ...listing,
        title: `A home in ${listing.city}`,
        displayPrice: price,
        details: [
          `${listing.type} · ${listing.location}`,
          stay ? `${stay.dates} · ${stay.nights} ${stay.nights === 1 ? "night" : "nights"}` : `Availability: ${listing.dates}`,
          price,
          stay?.total ? listing.price : undefined,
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

export function searchAlertTelegram(message: SearchAlertMessage) {
  const copy = searchAlertCopy(message);
  const first = message.listings[0];
  const manage = { text: "Manage alerts", url: copy.manage };
  if (message.frequency === "instant" && first) {
    return { method: "sendPhoto", params: {
      photo: first.cover, parse_mode: "HTML",
      caption: [
        `<b>${escapeHtml(copy.headline)}</b>`,
        `<b>${escapeHtml(first.title.length > 140 ? `${first.title.slice(0, 139)}…` : first.title)}</b>`,
        [`📍 ${first.location} · ${first.type}`, `📅 ${compactDates(first.dates)}`].map(escapeHtml).join("\n"),
        [first.price, first.estimate, first.qualification, first.deposit, first.illustrated && illustratedOfferLabel]
          .filter((line): line is string => Boolean(line)).map(escapeHtml).join("\n"),
        "Matches your saved search criteria.",
      ].filter(Boolean).join("\n\n"),
      reply_markup: { inline_keyboard: [[{ text: "View listing", url: first.url }, manage]] },
    } } as const;
  }
  if (!first) return null;
  const heading = `<b>${escapeHtml(copy.telegramHeadline)}</b>`;
  const listingLines = (item: SearchAlertListing) => [
    `<b>${escapeHtml(shorten(item.title, 140))}</b>`,
    ...[shorten(item.location, 160) + " · " + item.type, compactDates(item.dates), item.price, item.estimate,
      item.qualification, item.deposit, item.illustrated && illustratedOfferLabel]
      .filter((line): line is string => Boolean(line)).map(escapeHtml),
    `<a href="${escapeHtml(item.url)}">View listing</a>`,
  ].join("\n");
  const replyMarkup = { inline_keyboard: [[{ text: copy.all.label, url: copy.all.url }, manage]] };
  if (message.listings.length === 1) {
    return { method: "sendPhoto", params: {
      photo: first.cover, parse_mode: "HTML", caption: `${heading}\n\n${listingLines(first)}`, reply_markup: replyMarkup,
    } } as const;
  }
  const photos = message.listings.slice(0, detailedLimit);
  const rest = message.listings.slice(detailedLimit);
  const lines: string[] = [];
  let length = 0;
  for (const item of rest) {
    const line = listingLines(item);
    if (length + line.length + 2 > 3650) break;
    lines.push(line);
    length += line.length + 2;
  }
  const hidden = rest.length - lines.length;
  const text = rest.length ? [`<b>And ${rest.length} more ${rest.length === 1 ? "home" : "homes"}.</b>`, ...lines,
    hidden ? `${hidden} more in your matching results.` : ""].filter(Boolean).join("\n\n")
    : "Manage your saved search or see all matching homes.";
  return {
    method: "sendMediaGroup", params: { media: photos.map((item, index) => ({
      type: "photo", media: item.cover, parse_mode: "HTML",
      caption: [
        index === 0 ? heading : "",
        listingLines(item),
        index === photos.length - 1 ? `<a href="${escapeHtml(copy.manage)}">Manage alerts</a>` : "",
      ].filter(Boolean).join("\n\n"),
    })) },
    followup: { text, parse_mode: "HTML", disable_notification: true, link_preview_options: { is_disabled: true }, reply_markup: replyMarkup },
  } as const;
}

function shorten(value: string, limit: number) {
  return value.length > limit ? `${value.slice(0, limit - 1)}…` : value;
}
