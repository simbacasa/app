import { afterAll, expect, it } from "vitest";
import { eq, inArray } from "drizzle-orm";
import { getDb, getSql } from "@/db";
import { users } from "@/db/schema";
import { createUser, hasTestDatabase, testSql } from "@/test/db-fixtures";
import { invitationConnections, setInvitationConnectionVisibility } from "../invitation-connections";
import { checkCommunityAccess } from "../onboarding";

const inviter = "itest_connection_inviter";
const guest = "itest_connection_guest";
const independent = "itest_connection_independent";
const ids = [inviter, guest, independent];
const db = hasTestDatabase ? testSql() : null!;

afterAll(async () => {
  if (hasTestDatabase) {
    await db`delete from users where id in ${db(ids)}`;
    await db.end();
    await getSql().end({ timeout: 2 });
  }
});

it.skipIf(!hasTestDatabase)("uses redeemed attribution and requires two active consents before showing a completed connection", async () => {
  for (const id of ids) await createUser(db, id);
  const orm = getDb();
  const user = async (id: string) => (await orm.select().from(users).where(eq(users.id, id)))[0]!;
  await orm.update(users).set({ inviteCode: "itestconnectioncode" }).where(eq(users.id, inviter));
  await orm.update(users).set({ memberStatus: "pending", onboardingCompletedAt: null }).where(eq(users.id, guest));
  expect(await checkCommunityAccess(await user(guest), "itestconnectioncode")).toEqual({ ok: true });
  const attributed = await user(guest);
  expect(attributed).toMatchObject({ invitedById: inviter, communityEntrySource: "invitation" });
  expect((await invitationConnections(await user(inviter), inviter)).invited).toEqual([]);

  await orm.update(users).set({ memberStatus: "member", onboardingCompletedAt: new Date() })
    .where(inArray(users.id, ids));
  // An old FK or unconfirmed attribution cannot turn a Telegram application into a connection.
  await orm.update(users).set({ invitedById: inviter, communityEntrySource: "telegram" }).where(eq(users.id, independent));
  const owner = await user(inviter);
  const invitee = await user(guest);
  const other = await user(independent);
  await setInvitationConnectionVisibility(owner, true);
  await setInvitationConnectionVisibility(other, true);
  expect((await invitationConnections(owner, inviter)).invited).toEqual([]);
  await setInvitationConnectionVisibility(invitee, true);
  expect((await invitationConnections(owner, inviter)).invited.map(person => person.id)).toEqual([guest]);
  expect((await invitationConnections(invitee, guest)).invitedBy?.id).toBe(inviter);
  expect((await invitationConnections(other, guest)).invitedBy?.id).toBe(inviter);
  expect((await invitationConnections(other, inviter)).invited.map(person => person.id)).toEqual([guest]);
  expect((await invitationConnections({ ...other, idCheckStatus: "none" }, inviter)).invited).toEqual([]);
  await orm.update(users).set({ onboardingCompletedAt: null }).where(eq(users.id, inviter));
  expect((await invitationConnections(other, inviter)).invited).toEqual([]);
  expect((await invitationConnections(other, guest)).invitedBy).toBeNull();
  await orm.update(users).set({ onboardingCompletedAt: new Date() }).where(eq(users.id, inviter));
  expect((await invitationConnections({ ...other, idCheckStatus: "none" }, guest)).invitedBy).toBeNull();

  await setInvitationConnectionVisibility(owner, false);
  expect((await invitationConnections(other, guest)).invitedBy).toBeNull();
  expect((await invitationConnections(other, inviter)).invited).toEqual([]);
  await setInvitationConnectionVisibility(owner, true);
  await orm.update(users).set({ invitationHistoryHidden: true }).where(eq(users.id, guest));
  expect((await invitationConnections(owner, inviter)).invited).toEqual([]);
  await orm.update(users).set({ invitationHistoryHidden: false }).where(eq(users.id, guest));
  await orm.delete(users).where(eq(users.id, inviter));
  expect((await user(guest)).invitedById).toBeNull();
  expect((await invitationConnections(invitee, guest)).invitedBy).toBeNull();
});
