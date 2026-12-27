import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { cleanup, createUser, hasTestDatabase, testSql } from "@/test/db-fixtures";
import { getDb } from "@/db";
import { listingMembershipVisibilityLabel } from "@/lib/listing-membership-label";

describe.skipIf(!hasTestDatabase)("membership label in My Posts", () => {
  const end = new Date("2027-03-01T12:00:00Z");
  const days = (count: number) => new Date(end.getTime() + count * 86_400_000);
  const userId = "itest_membership_label";
  let sql: ReturnType<typeof testSql>;

  beforeAll(async () => {
    sql = testSql();
    getDb(); // As in the app, Drizzle shares the connection and turns off date parsing.
    await cleanup(sql);
    await createUser(sql, userId);
    await sql`INSERT INTO listing_publication_entitlements (user_id, kind, post_id, source)
      VALUES (${userId}, 'offer', 987654321, 'paid')`;
    await sql`INSERT INTO publishing_memberships (user_id, starts_at, ends_at, source)
      VALUES (${userId}, ${days(-365).toISOString()}, ${end.toISOString()}, 'payment')`;
  });
  afterAll(async () => {
    await cleanup(sql);
    await sql.end();
  });

  it.each([
    ["during the membership", -1, null],
    ["in the days after it ends", 1, "Will be hidden on 8 Mar 2027"],
    ["once those days are over", 8, "Hidden after membership ended"],
  ])("%s", async (_, day, expected) => {
    const label = await listingMembershipVisibilityLabel(userId, "en", days(day));
    expect(label("offer", 987654321)).toBe(expected);
  });
});
