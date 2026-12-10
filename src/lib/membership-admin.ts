import { randomUUID } from "node:crypto";
import { and, eq, gt } from "drizzle-orm";
import { getDb } from "@/db";
import { membershipBillingEvents, publishingMemberships, users } from "@/db/schema";
import { billingLock } from "./membership-renewal";

type Exception = { kind: "grant"; endsAt: Date } | { kind: "revoke"; paymentId: number };

export async function administerMembershipException(adminId: string, userId: string, reason: string, exception: Exception) {
  const now = new Date();
  const explanation = reason.trim();
  if (!explanation || explanation.length > 1000) return false;
  return getDb().transaction(async (tx) => {
    await billingLock(tx, userId);
    const [member] = await tx.select({ id: users.id }).from(users).where(eq(users.id, userId)).limit(1);
    if (!member) return false;
    let paymentId: number;
    let endsAt: Date;
    if (exception.kind === "grant") {
      if (!Number.isFinite(exception.endsAt.getTime()) || exception.endsAt <= now) return false;
      const [grant] = await tx.insert(publishingMemberships).values({
        userId, startsAt: now, endsAt: exception.endsAt, source: "admin",
      }).returning({ id: publishingMemberships.id });
      paymentId = grant.id;
      endsAt = exception.endsAt;
    } else {
      const [revoked] = await tx.update(publishingMemberships).set({ endsAt: now })
        .where(and(eq(publishingMemberships.id, exception.paymentId), eq(publishingMemberships.userId, userId),
          eq(publishingMemberships.source, "admin"), gt(publishingMemberships.endsAt, now)))
        .returning({ id: publishingMemberships.id });
      if (!revoked) return false;
      paymentId = revoked.id;
      endsAt = now;
    }
    await tx.insert(membershipBillingEvents).values({
      key: `admin:${randomUUID()}`, userId, kind: `admin-${exception.kind}`,
      details: { adminId, reason: explanation, paymentId, endsAt: endsAt.toISOString() },
    });
    return true;
  });
}
