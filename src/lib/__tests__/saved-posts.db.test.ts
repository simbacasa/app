import { afterAll, beforeAll, expect, it } from "vitest";
import { getSql } from "@/db";
import { createListing, createRequest, createUser, hasTestDatabase, testSql } from "@/test/db-fixtures";
import { readSavedPostKey } from "../saved-post-key";
import { loadSavedPosts, savedCount, savedKeys, savePost, unsavePost } from "../saved-posts";

const owner = "itest_saved_owner";
const member = "itest_saved_member";
const other = "itest_saved_other";
const db = hasTestDatabase ? testSql() : null!;
let offer: number;
let search: number;

beforeAll(async () => {
  if (!hasTestDatabase) return;
  for (const id of [owner, member, other]) await createUser(db, id);
  offer = await createListing(db, owner, "published", "Saved secret title");
  search = await createRequest(db, owner, "open");
});

afterAll(async () => {
  if (!hasTestDatabase) return;
  await db`delete from users where id in (${owner}, ${member}, ${other})`;
  await db.end();
  await getSql().end({ timeout: 2 });
});

const states = async () => Object.fromEntries((await loadSavedPosts(member)).map(post => [post.kind, post.state]));

it.skipIf(!hasTestDatabase)("saves once, only live posts of other people, and only for that member", async () => {
  expect(await savePost(member, "offer", offer)).toBe(true);
  expect(await savePost(member, "offer", offer)).toBe(true);
  expect(await savePost(member, "search", search)).toBe(true);
  expect(await savePost(owner, "offer", offer)).toBe(false);
  expect(await savePost(owner, "search", search)).toBe(false);
  expect(await savePost(member, "offer", 2_147_483_647)).toBe(false);
  expect(await savedCount(member)).toBe(2);
  expect((await savedKeys(member)).saved).toEqual([`search-${search}`, `offer-${offer}`]);
  expect(await savedKeys(owner)).toEqual({ saved: [], own: [`offer-${offer}`, `search-${search}`] });
  await unsavePost(other, readSavedPostKey(`offer-${offer}`)!);
  expect(await savedCount(member)).toBe(2);
  expect(await states()).toEqual({ offer: "live", search: "live" });
});

it.skipIf(!hasTestDatabase)("keeps offline posts and says nothing about removed ones", async () => {
  for (const [home, person] of [["paused", "paused"], ["taken", "found"], ["published", "expired"]]) {
    await db`update listings set status=${home} where id=${offer}`;
    await db`update housing_requests set status=${person} where id=${search}`;
    expect(await states()).toEqual({ offer: home === "published" ? "live" : "away", search: "away" });
  }
  await db`update listings set status='paused' where id=${offer}`;
  expect(await savePost(other, "offer", offer)).toBe(false);

  for (const [home, person] of [["archived", "closed"], ["hidden", "hidden"]]) {
    await db`update listings set status=${home} where id=${offer}`;
    await db`update housing_requests set status=${person} where id=${search}`;
    expect(await states()).toEqual({ offer: "removed", search: "removed" });
    expect(JSON.stringify(await loadSavedPosts(member))).not.toMatch(/secret|itest/i);
  }
  await db`update listings set status='published' where id=${offer}`;
  await db`update housing_requests set status='open' where id=${search}`;
  await db`update users set is_banned=true where id=${owner}`;
  expect(await states()).toEqual({ offer: "removed", search: "removed" });
  await db`update users set is_banned=false where id=${owner}`;
  expect(await states()).toEqual({ offer: "live", search: "live" });
});

it.skipIf(!hasTestDatabase)("leaves a note to clear when a post is deleted and goes with the account", async () => {
  await db`delete from listings where id=${offer}`;
  const removed = (await loadSavedPosts(member)).find(post => post.kind === "offer")!;
  expect(removed).toEqual({ key: expect.stringMatching(/^removed-\d+$/), kind: "offer", state: "removed" });
  await unsavePost(other, readSavedPostKey(removed.key)!);
  expect(await savedCount(member)).toBe(2);
  await unsavePost(member, readSavedPostKey(removed.key)!);
  expect((await savedKeys(member)).saved).toEqual([`search-${search}`]);
  await db`delete from users where id=${member}`;
  expect(await savedCount(member)).toBe(0);
});
