import { and, eq, isNotNull, or } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { getDb } from "@/db";
import { invitationConnectionVisibility as visibility, users, type User } from "@/db/schema";
import { onboardingReady } from "./onboarding-progress";

export type InvitationConnectionPerson = Pick<User, "id" | "name" | "image" | "profileSticker">;
const inviter = alias(users, "connection_inviter");
const inviterVisibility = alias(visibility, "connection_inviter_visibility");
const ready = (person: typeof users | typeof inviter) => and(
  eq(person.memberStatus, "member"), eq(person.isBanned, false), eq(person.idCheckStatus, "verified"),
  or(eq(person.communityActivationRequired, false), isNotNull(person.communityActivatedAt)),
  or(eq(person.accountEmailRequired, false), isNotNull(person.accountEmailVerifiedAt)),
  isNotNull(person.onboardingCompletedAt),
);

export async function invitationConnections(viewer: User, profileId: string): Promise<{
  visible: boolean; invitedBy: InvitationConnectionPerson | null; invited: InvitationConnectionPerson[];
}> {
  if (!onboardingReady(viewer)) return { visible: false, invitedBy: null, invited: [] };
  const db = getDb();
  const self = viewer.id === profileId;
  const [rows, consent] = await Promise.all([
    db.select({
      invited: { id: users.id, name: users.name, image: users.image, profileSticker: users.profileSticker },
      inviter: { id: inviter.id, name: inviter.name, image: inviter.image, profileSticker: inviter.profileSticker },
    }).from(users)
      .innerJoin(inviter, eq(users.invitedById, inviter.id))
      .innerJoin(visibility, eq(users.id, visibility.userId))
      .innerJoin(inviterVisibility, eq(inviter.id, inviterVisibility.userId))
      .where(and(
        or(eq(users.id, profileId), eq(inviter.id, profileId)),
        eq(users.communityEntrySource, "invitation"),
        eq(users.invitationHistoryHidden, false), ready(users), ready(inviter),
      )).orderBy(users.name, users.id),
    self ? db.select({ id: visibility.userId }).from(visibility).where(eq(visibility.userId, profileId)).limit(1) : [],
  ]);
  return {
    visible: consent.length > 0,
    invitedBy: rows.find(row => row.invited.id === profileId)?.inviter ?? null,
    invited: rows.filter(row => row.inviter.id === profileId).map(row => row.invited),
  };
}

export async function setInvitationConnectionVisibility(viewer: User, enabled: boolean) {
  const db = getDb();
  if (!enabled) {
    await db.delete(visibility).where(eq(visibility.userId, viewer.id));
    return;
  }
  if (onboardingReady(viewer)) await db.insert(visibility).values({ userId: viewer.id }).onConflictDoNothing();
}
