import { afterAll, beforeAll, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { cleanup, createUser, hasTestDatabase, testSql } from "@/test/db-fixtures";
import { getPublicProfile } from "../members";

const sql = hasTestDatabase ? testSql() : null;
const ownerId = "itest_external_link_owner";
const viewerId = "itest_external_link_viewer";
const address = "https://portfolio.example/work";

beforeAll(async () => {
  if (!sql) return;
  await createUser(sql, ownerId);
  await createUser(sql, viewerId);
  await sql`UPDATE users SET social_url = ${address} WHERE id = ${ownerId}`;
});

afterAll(async () => {
  if (!sql) return;
  await cleanup(sql);
  await sql.end();
});

it.skipIf(!hasTestDatabase)("projects a profile website only for an eligible community viewer", async () => {
  const [viewer] = await getDb().select().from(users).where(eq(users.id, viewerId));
  expect((await getPublicProfile(ownerId))?.socialUrl).toBeNull();
  expect((await getPublicProfile(ownerId, { ...viewer, memberStatus: "pending" }))?.socialUrl).toBeNull();
  expect((await getPublicProfile(ownerId, { ...viewer, isBanned: true }))?.socialUrl).toBeNull();
  expect((await getPublicProfile(ownerId, viewer))?.socialUrl).toBe(address);
});
