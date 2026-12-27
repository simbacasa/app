import { and, eq, sql } from "drizzle-orm";
import { housingRequests, listings, membershipBillingEvents, reports, users } from "@/db/schema";
import { assertHqMemberTarget, HqMemberError } from "./hq-member-safety";
import { PostModerationError, requireRestorablePost } from "./post-moderation";
import { OfferCityLimitError, PostLimitError, withPostOwnerLock, type PostKind, type Tx } from "./post-limits";

export async function changeMemberInvitationAccess(id: string, actor: string, disabled: boolean, reason: string) {
  return withPostOwnerLock(id, async tx => {
    await assertHqMemberTarget(tx, id, actor);
    const [row] = await tx.update(users).set(disabled ? { invitationsDisabled: true, inviteCode: null } : { invitationsDisabled: false })
      .where(and(eq(users.id, id), eq(users.memberStatus, "member"), eq(users.isBanned, false))).returning({ id: users.id });
    if (!row) throw new HqMemberError("Only a current, unsuspended member can change invitation access.");
    await tx.execute(sql`INSERT INTO hq_audit (actor_id, action, target, reason)
      VALUES (${actor}, ${disabled ? "invitation-disable" : "invitation-enable"}, ${id}, ${reason})`);
  });
}

/** Hide every live post of a suspended or removed member. Restoring them can bring these back. */
export async function hideMemberPosts(tx: Tx, id: string) {
  const updatedAt = Date.now();
  const offers = await tx.update(listings).set({ status: "hidden", hiddenByMemberSuspension: true, updatedAt })
    .where(and(eq(listings.hostId, id), eq(listings.status, "published"))).returning({ id: listings.id });
  const searches = await tx.update(housingRequests).set({ status: "hidden", hiddenByMemberSuspension: true, updatedAt })
    .where(and(eq(housingRequests.seekerId, id), eq(housingRequests.status, "open"))).returning({ id: housingRequests.id });
  return [...offers.map(({ id }) => ({ kind: "offer" as PostKind, id })), ...searches.map(({ id }) => ({ kind: "search" as PostKind, id }))];
}

export async function changeMemberSuspension(id: string, actor: string, suspend: boolean, reason: string | null, reportId?: number) {
  return withPostOwnerLock(id, async tx => {
    await assertHqMemberTarget(tx, id, actor);
    const [person] = await tx.update(users).set({ isBanned: suspend, updatedAt: new Date() })
      .where(and(eq(users.id, id), eq(users.isBanned, !suspend), suspend ? eq(users.memberStatus, "member") : undefined)).returning({ id: users.id });
    if (!person) throw new HqMemberError(suspend ? "Only an unsuspended member can be suspended." : "This member is already active.");
    const updatedAt = Date.now();
    const changes: { kind: PostKind; id: number }[] = [];
    if (suspend) {
      changes.push(...await hideMemberPosts(tx, id));
    } else {
      // The removal no longer applies, so its reason goes too. The refund stays on record.
      await tx.update(membershipBillingEvents).set({ kind: "member-removal-reversed", details: sql`${membershipBillingEvents.details} - 'reason'` })
        .where(and(eq(membershipBillingEvents.userId, id), eq(membershipBillingEvents.kind, "member-removed")));
      for (const kind of ["offer", "search"] as const) {
        const table = kind === "offer" ? listings : housingRequests;
        const owner = kind === "offer" ? listings.hostId : housingRequests.seekerId;
        const posts = await tx.select({ id: table.id, status: table.status, pausedReason: table.pausedReason })
          .from(table).where(and(eq(owner, id), eq(table.hiddenByMemberSuspension, true))).orderBy(table.id).for("update");
        for (const post of posts) {
          let restore = post.status === "hidden";
          if (restore) {
            try {
              await requireRestorablePost(tx, kind, post.id, id, post.pausedReason);
            } catch (error) {
              if (!(error instanceof PostModerationError || error instanceof PostLimitError || error instanceof OfferCityLimitError)) throw error;
              restore = false;
            }
          }
          if (kind === "offer") await tx.update(listings).set({ hiddenByMemberSuspension: false, updatedAt, ...(restore ? { status: "published" } : {}) })
            .where(eq(listings.id, post.id));
          else await tx.update(housingRequests).set({ hiddenByMemberSuspension: false, updatedAt, ...(restore ? { status: "open" } : {}) })
            .where(eq(housingRequests.id, post.id));
          if (restore) changes.push({ kind, id: post.id });
        }
      }
    }
    if (reportId) {
      const [report] = await tx.update(reports).set({ status: "actioned", resolvedAt: updatedAt })
        .where(and(eq(reports.id, reportId), eq(reports.status, "open"))).returning({ id: reports.id });
      if (!report) throw new HqMemberError("This report has already been handled.");
    }
    const action = suspend ? (reportId ? "member-moderation-suspended" : "member-suspended") : "member-restored";
    const [event] = await tx.execute<{ id: string }>(sql`INSERT INTO hq_audit (actor_id, action, target, reason)
      VALUES (${actor}, ${action}, ${id}, ${reason}) RETURNING id`);
    return { posts: changes, eventId: String(event.id) };
  });
}
