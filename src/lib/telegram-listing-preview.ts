import { escapeHtml } from "./message-links";

export type TelegramListingPreview = {
  kind: "offer" | "search";
  title: string;
  location: string;
  dates: string;
  price?: string | null;
};

export function telegramListingAction(kind: TelegramListingPreview["kind"]) {
  return kind === "offer" ? "View home on SimbaCasa" : "View home seeker on SimbaCasa";
}

export function telegramListingCaption(preview: TelegramListingPreview) {
  return [`<b>${escapeHtml(preview.title)}</b>`,
    ...[preview.location, preview.dates, preview.price].filter((line): line is string => Boolean(line)).map(escapeHtml),
  ].join("\n");
}
