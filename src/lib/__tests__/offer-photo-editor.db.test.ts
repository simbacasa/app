import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { cleanup, createListing, createUser, hasTestDatabase, testSql } from "@/test/db-fixtures";
import { getListing } from "../listings";

const session = vi.hoisted(() => ({ member: "itest_offer_photo_owner" }));
const owner = "itest_offer_photo_owner";
const visitor = "itest_offer_photo_visitor";
const first = "listings/photo-editor/first.jpg";
const second = "listings/photo-editor/second.jpg";
const sql = hasTestDatabase ? testSql() : null;

vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("../session", async load => ({
  ...await load<typeof import("../session")>(),
  requirePublisher: async () => ({ id: session.member }),
}));

beforeAll(async () => {
  if (!sql) return;
  await createUser(sql, owner);
  await createUser(sql, visitor);
});
afterAll(async () => {
  if (!sql) return;
  await cleanup(sql);
  await sql.end();
});

it.skipIf(!hasTestDatabase)("changes a cover atomically, rejects stale saves and preserves offer state when restoring the illustration", async () => {
  const id = await createListing(sql!, owner, "paused");
  await sql!`INSERT INTO listing_photos (listing_id, r2_key, sort_order, created_at)
    VALUES (${id}, ${first}, 0, 0), (${id}, ${second}, 1, 0)`;
  const start = (await getListing(id))!;
  const { PUT } = await import("@/app/api/listings/[id]/photos/route");
  type Selection = { keys: string[]; framing?: { x: number; y: number } };
  const save = (original: Selection, next: Selection) => PUT(new Request("http://localhost", {
    method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ original, next }),
  }), { params: Promise.resolve({ id: String(id) }) });
  const original = { keys: [first, second] };
  const changed = { keys: [second, first], framing: { x: 25, y: 70 } };

  session.member = visitor;
  expect((await save(original, changed)).status).toBe(404);
  session.member = owner;
  expect((await save(original, changed)).status).toBe(200);
  expect(await getListing(id)).toMatchObject({
    photoKeys: changed.keys, propertyDetails: { coverFraming: changed.framing },
    status: start.status, blocks: start.blocks, priceNightCents: start.priceNightCents,
  });
  expect((await save(original, { keys: [] })).status).toBe(409);
  await sql!`update listings set status = 'published', launch_entitled = true where id = ${id}`;
  expect((await save(changed, { keys: [] })).status).toBe(400);
  expect((await getListing(id))!.photoKeys).toEqual(changed.keys);
  const remaining = { keys: [second], framing: changed.framing };
  expect((await save(changed, remaining)).status).toBe(200);
  expect((await save(remaining, { keys: [] })).status).toBe(400);
  await sql!`update listings set status = 'paused' where id = ${id}`;
  expect((await save(remaining, { keys: [] })).status).toBe(200);
  expect(await getListing(id)).toMatchObject({
    photoKeys: [], propertyDetails: { coverFraming: null },
    status: start.status, blocks: start.blocks, priceNightCents: start.priceNightCents,
  });
});
