import { getSql } from "@/db";
import { LISTING_GRACE_DAYS } from "./listing-visibility-policy";

/** Tells owners in My Posts when a post published with a paid membership is or will be hidden. */
export async function listingMembershipVisibilityLabel(userId: string, language: "en" | "de", now: Date) {
  const referenceTime = now.toISOString();
  const rows = await getSql()<{ kind: "offer" | "search"; post_id: number; ends_at: string | Date | null }[]>`
    SELECT DISTINCT e.kind, e.post_id, paid.ends_at
    FROM listing_publication_entitlements e
    CROSS JOIN LATERAL (
      SELECT max(p.ends_at) AS ends_at FROM publishing_memberships p
      WHERE p.user_id = e.user_id AND p.starts_at <= ${referenceTime}::timestamptz
    ) paid
    WHERE e.user_id = ${userId} AND e.source IN ('paid', 'grace')
      AND (paid.ends_at <= ${referenceTime}::timestamptz OR paid.ends_at IS NULL)
  `;
  const format = new Intl.DateTimeFormat(language === "de" ? "de-DE" : "en-GB", {
    dateStyle: "medium", timeZone: "Europe/Berlin",
  });
  // Drizzle turns off date parsing on the shared connection, so ends_at arrives as text.
  const ends = new Map(rows.map(row => [`${row.kind}:${row.post_id}`, row.ends_at ? new Date(new Date(row.ends_at).getTime() + LISTING_GRACE_DAYS * 86_400_000) : null]));
  return (kind: "offer" | "search", id: number) => {
    const key = `${kind}:${id}`;
    if (!ends.has(key)) return null;
    const end = ends.get(key);
    if (!end || end <= now) return language === "de" ? "Nach Mitgliedschaftsende ausgeblendet" : "Hidden after membership ended";
    return language === "de" ? `Wird am ${format.format(end)} ausgeblendet` : `Will be hidden on ${format.format(end)}`;
  };
}
