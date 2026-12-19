import { and, eq, isNotNull, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import { membershipSupportContacts } from "@/db/schema";

export async function requestMembershipContact(userId: string) {
  await getDb().insert(membershipSupportContacts).values({ userId }).onConflictDoUpdate({
    target: membershipSupportContacts.userId,
    set: { requestedAt: new Date(), contactedAt: null },
    setWhere: isNotNull(membershipSupportContacts.contactedAt),
  });
}

export async function completeMembershipContact(userId: string) {
  const [row] = await getDb().update(membershipSupportContacts).set({ contactedAt: new Date() })
    .where(and(eq(membershipSupportContacts.userId, userId), isNull(membershipSupportContacts.contactedAt)))
    .returning({ userId: membershipSupportContacts.userId });
  return Boolean(row);
}
