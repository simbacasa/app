import { redirect } from "next/navigation";

type Raw = Record<string, string | string[] | undefined>;

/**
 * Old links: /search?tab=people (Explore had tabs for a day) now lives at
 * /search/people, with the rest of the search kept.
 */
export function redirectOldPeopleTab(raw: Raw): void {
  if (raw.tab !== "people") return;
  const q = new URLSearchParams();
  for (const [key, value] of Object.entries(raw)) {
    if (typeof value === "string" && key !== "tab") q.set(key, value);
  }
  const s = q.toString();
  redirect(s ? `/search/people?${s}` : "/search/people");
}
