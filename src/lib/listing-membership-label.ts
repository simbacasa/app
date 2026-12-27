import { getSql } from "@/db";
import { LISTING_GRACE_DAYS } from "./listing-visibility-policy";

type PostKind = "offer" | "search";

/** The day each post published with a paid membership is or was hidden, once that membership is over. */
async function hiddenAfterMembership(userId: string, now: Date) {
  const referenceTime = now.toISOString();
  const rows = await getSql()<{ kind: PostKind; post_id: number; ends_at: string | Date | null }[]>`
    SELECT DISTINCT e.kind, e.post_id, paid.ends_at
    FROM listing_publication_entitlements e
    CROSS JOIN LATERAL (
      SELECT max(p.ends_at) AS ends_at FROM publishing_memberships p
      WHERE p.user_id = e.user_id AND p.starts_at <= ${referenceTime}::timestamptz
    ) paid
    WHERE e.user_id = ${userId} AND e.source IN ('paid', 'grace')
      AND (paid.ends_at <= ${referenceTime}::timestamptz OR paid.ends_at IS NULL)
      AND NOT EXISTS (SELECT 1 FROM listings l WHERE e.kind = 'offer' AND l.id = e.post_id AND l.launch_entitled)
      AND NOT EXISTS (SELECT 1 FROM housing_requests r WHERE e.kind = 'search' AND r.id = e.post_id AND r.launch_entitled)
  `;
  // Drizzle turns off date parsing on the shared connection, so ends_at arrives as text.
  return new Map(rows.map(row => [`${row.kind}:${row.post_id}`,
    row.ends_at ? new Date(new Date(row.ends_at).getTime() + LISTING_GRACE_DAYS * 86_400_000) : null]));
}

function hiddenDay(date: Date, language: "en" | "de") {
  return new Intl.DateTimeFormat(language === "de" ? "de-DE" : "en-GB", { dateStyle: "medium", timeZone: "Europe/Berlin" }).format(date);
}

/** Tells owners in My Posts when a post published with a paid membership is or will be hidden. */
export async function listingMembershipVisibilityLabel(userId: string, language: "en" | "de", now: Date) {
  const ends = await hiddenAfterMembership(userId, now);
  return (kind: PostKind, id: number) => {
    const key = `${kind}:${id}`;
    if (!ends.has(key)) return null;
    const end = ends.get(key);
    if (!end || end <= now) return language === "de" ? "Nach Mitgliedschaftsende ausgeblendet" : "Hidden after membership ended";
    return language === "de" ? `Wird am ${hiddenDay(end, language)} ausgeblendet` : `Will be hidden on ${hiddenDay(end, language)}`;
  };
}

/** For the owner's own view of one post: null while other members can see it as usual. */
export async function postMembershipEnd(userId: string, kind: PostKind, id: number, language: "en" | "de", now = new Date()) {
  const ends = await hiddenAfterMembership(userId, now);
  const key = `${kind}:${id}`;
  if (!ends.has(key)) return null;
  const end = ends.get(key);
  return end && end > now ? { hidden: false as const, on: hiddenDay(end, language) } : { hidden: true as const };
}
