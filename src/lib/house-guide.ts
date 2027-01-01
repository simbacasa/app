/**
 * The house guide: a host's short notes about their home. It is written once per home and
 * shared with one guest at a time. The guest reads it until the last day of their stay.
 */
import { and, eq, ne } from "drizzle-orm";
import { getDb } from "@/db";
import { houseGuides, houseGuideShares, listings, stays, users } from "@/db/schema";
import { todayInBerlin } from "./dates";
import { experienceForParticipant } from "./home-sharing-experiences";
import type { HouseNote } from "./house-notes";

const ownHome = (listingId: number, hostId: string) =>
  and(eq(listings.id, listingId), eq(listings.hostId, hostId), ne(listings.status, "hidden"));

/** The host's own home with its guide, or null. */
export async function hostHouseGuide(listingId: number, hostId: string) {
  const [row] = await getDb().select({
    title: listings.title, city: listings.city, neighbourhood: listings.neighbourhood, details: listings.propertyDetails, notes: houseGuides.notes,
  }).from(listings).leftJoin(houseGuides, eq(houseGuides.listingId, listings.id)).where(ownHome(listingId, hostId)).limit(1);
  return row ? { ...row, notes: row.notes ?? [] } : null;
}

/** Saves the notes. Without any, there is no guide. */
export async function saveHouseGuide(listingId: number, hostId: string, notes: HouseNote[]) {
  return getDb().transaction(async tx => {
    const [home] = await tx.select({ id: listings.id }).from(listings).where(ownHome(listingId, hostId)).for("update").limit(1);
    if (!home) return false;
    if (notes.length) {
      const updatedAt = new Date();
      await tx.insert(houseGuides).values({ listingId, notes, updatedAt })
        .onConflictDoUpdate({ target: houseGuides.listingId, set: { notes, updatedAt } });
    } else await tx.delete(houseGuides).where(eq(houseGuides.listingId, listingId));
    return true;
  });
}

type Experience = NonNullable<Awaited<ReturnType<typeof experienceForParticipant>>>;

/** The stay is ahead or going on, its last day included. */
function running({ periods, denied }: Experience, today: number) {
  const kept = periods.filter(period => !period.cancelled_at);
  return kept.length > 0 && !denied.mine && !denied.other && kept.some(period => period.ends_on === null || period.ends_on >= today);
}

/** Where the guide of a stay stands, for either of its two people. */
export async function stayHouseGuide(arrangement: string, experience: Experience, today = todayInBerlin()) {
  const listingId = experience.periods.find(period => !period.cancelled_at && period.listing_id)?.listing_id;
  if (!listingId || !experience.periods[0].guest_id) return null;
  const db = getDb();
  const [[home], [share]] = await Promise.all([
    db.select({ notes: houseGuides.notes, neighbourhood: listings.neighbourhood, city: listings.city }).from(listings)
      .leftJoin(houseGuides, eq(houseGuides.listingId, listings.id))
      .where(and(eq(listings.id, listingId), ne(listings.status, "hidden"))).limit(1),
    db.select({ open: houseGuideShares.open, guestNote: houseGuideShares.guestNote }).from(houseGuideShares)
      .where(eq(houseGuideShares.arrangementId, arrangement)).limit(1),
  ]);
  const current = Boolean(home) && experience.available && running(experience, today);
  return {
    listingId, home: home ?? null,
    written: Boolean(home?.notes?.length),
    /** The host can switch it on and off. */
    current, open: Boolean(share?.open),
    /** The guest can read it now. */
    readable: current && Boolean(share?.open && home?.notes?.length),
    started: experience.periods.some(period => !period.cancelled_at && (period.starts_on === null || period.starts_on <= today)),
    guestNote: share?.guestNote ?? null,
  };
}

/** "opened" only the first time, so that the guest hears about it once. */
export async function shareHouseGuide(arrangement: string, hostId: string, open: boolean): Promise<"opened" | "saved" | "missing" | "closed"> {
  const experience = await experienceForParticipant(arrangement, hostId);
  if (!experience?.asHost) return "missing";
  const guide = await stayHouseGuide(arrangement, experience);
  if (!guide) return "missing";
  if (open && (!guide.current || !guide.written)) return "closed";
  if (!open) {
    await getDb().update(houseGuideShares).set({ open: false }).where(eq(houseGuideShares.arrangementId, arrangement));
    return "saved";
  }
  const created = await getDb().insert(houseGuideShares)
    .values({ arrangementId: arrangement, listingId: guide.listingId, guestId: experience.periods[0].guest_id! })
    .onConflictDoNothing().returning({ id: houseGuideShares.arrangementId });
  if (created.length) return "opened";
  await getDb().update(houseGuideShares).set({ open: true }).where(eq(houseGuideShares.arrangementId, arrangement));
  return "saved";
}

/** What the guest may read, or null. */
export async function guestHouseGuide(arrangement: string, guestId: string) {
  const experience = await experienceForParticipant(arrangement, guestId);
  if (!experience || experience.asHost) return null;
  const guide = await stayHouseGuide(arrangement, experience);
  return guide?.readable ? { host: experience.other.name, notes: guide.home!.notes!, place: housePlace(guide.home!), started: guide.started, guestNote: guide.guestNote } : null;
}

/** Right after recording who is staying: what the host needs to share the guide. */
export async function guideForNewStay(stayId: number) {
  const [row] = await getDb().select({ arrangement: stays.arrangementId, listingId: stays.listingId, name: users.name, notes: houseGuides.notes })
    .from(stays).innerJoin(users, eq(users.id, stays.guestId)).leftJoin(houseGuides, eq(houseGuides.listingId, stays.listingId))
    .where(eq(stays.id, stayId)).limit(1);
  return row?.arrangement && row.listingId ? { arrangement: row.arrangement, listingId: row.listingId,
    name: row.name?.trim().split(/\s+/)[0] || "your guest", written: Boolean(row.notes?.length) } : null;
}

/** The guest's few words for the host, or none to take them back. "left" only the first time. */
export async function leaveGuestNote(arrangement: string, guestId: string, text: string): Promise<"left" | "saved" | "missing"> {
  const guide = await guestHouseGuide(arrangement, guestId);
  if (!guide?.started) return "missing";
  await getDb().update(houseGuideShares).set({ guestNote: text || null, guestNoteAt: text ? new Date() : null })
    .where(and(eq(houseGuideShares.arrangementId, arrangement), eq(houseGuideShares.guestId, guestId)));
  return guide.guestNote || !text ? "saved" : "left";
}

export const housePlace = ({ neighbourhood, city }: { neighbourhood: string | null; city: string }) =>
  [neighbourhood, city].filter(Boolean).join(", ");

/** The two people of a share, for the message about it. */
export async function houseGuidePeople(arrangement: string) {
  const [row] = await getDb().select({ hostId: listings.hostId, guestId: houseGuideShares.guestId, host: users.name, title: listings.title, note: houseGuideShares.guestNote })
    .from(houseGuideShares).innerJoin(listings, eq(listings.id, houseGuideShares.listingId)).innerJoin(users, eq(users.id, listings.hostId))
    .where(eq(houseGuideShares.arrangementId, arrangement)).limit(1);
  if (!row) return null;
  const [guest] = await getDb().select({ name: users.name }).from(users).where(eq(users.id, row.guestId)).limit(1);
  return { ...row, guest: guest?.name ?? null };
}
