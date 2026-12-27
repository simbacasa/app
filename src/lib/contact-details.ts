/** Contact details in text that other members will read. Pure and safe for client imports. */

export const TELEGRAM_NAME = /(?<![\w@])@[a-z\d_]{3,}/gi;
export const INTERNATIONAL_PHONE = /\+\d(?:[ .()-]*\d){7,}/g;
export const LABELLED_PHONE = /\b(tel(?:ephone)?|phone|mobil|telefon|whatsapp)\s*[:.]?\s*0(?:[ .()/-]*\d){7,}/gi;
/** 0176 12345678 or (030) 1234567. Dots are left out, so dates such as 01.02.2027 don't match. */
const LOCAL_PHONE = /(?<![\d.,/-])0[1-9]\d(?:[ ()/-]{0,3}\d){6,10}(?!\d)/g;

/** Links that open a chat or ask for money. Other websites and email addresses are fine (Boris, 27 Dec 2026). */
export const CHAT_OR_PAYMENT_LINK = /(?:(?:https?:\/\/)?(?<![\w-])(?:t\.me|telegram\.(?:me|dog)|wa\.me|whatsapp\.com|paypal\.(?:me|com)|revolut\.me|wise\.com\/pay|monzo\.me|venmo\.com|cash\.app|buy\.stripe\.com)(?![\w-])|(?:tg|whatsapp):\/\/)[^\s<>"]*/gi;

export const CONTACT_DETAILS_IN_POST = "Please take out phone numbers, @names and links to Telegram, WhatsApp or payments. Members can reach you with “Get in touch”.";

export function mentionsContactDetails(text: string | null | undefined): boolean {
  return Boolean(text) && [TELEGRAM_NAME, INTERNATIONAL_PHONE, LABELLED_PHONE, LOCAL_PHONE, CHAT_OR_PAYMENT_LINK].some((pattern) => text!.search(pattern) >= 0);
}
