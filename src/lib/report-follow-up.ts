import { reportCategoryLabel, type ReportCategory, type ReportKind } from "./report-categories";

type Words = { category: ReportCategory | null; reason: string };

/** Separates a later report from the first. The email key in support-notifications.ts looks for it too. */
export const REPORTED_AGAIN = "Reported again on ";

const weight = (category: ReportCategory | null) => category === "scam" ? 2 : category === "outdated" ? 0 : 1;

/**
 * Someone reports the same post or member a second time. Returns the report with the new part added
 * and the more serious category, or null if it says nothing new.
 */
export function addToReport(current: Words, next: { category: ReportCategory | null; details: string }, kind: ReportKind | undefined, now: Date): Words | null {
  const label = (category: ReportCategory | null) => category && reportCategoryLabel(category, "en", kind);
  const added = [next.category !== current.category && label(next.category), next.details].filter(Boolean).join("\n");
  if (!added || current.reason.includes(added)) return null;
  const replaces = next.category !== current.category && weight(next.category) >= weight(current.category);
  const first = replaces && !current.reason.includes(REPORTED_AGAIN) && label(current.category);
  const date = now.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Berlin" });
  return {
    category: replaces ? next.category : current.category,
    reason: [first && `First reported as: ${first}`, current.reason, `${REPORTED_AGAIN}${date}:\n${added}`].filter(Boolean).join("\n\n"),
  };
}
