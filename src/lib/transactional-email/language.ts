import type { EmailLanguage } from "./render";

/** Browser locale and Telegram language do not opt a member into German emails. */
export function memberEmailLanguage(preference: unknown): EmailLanguage {
  return preference === "de" ? "de" : "en";
}
