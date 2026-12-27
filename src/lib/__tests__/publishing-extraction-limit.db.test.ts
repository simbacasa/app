import { afterAll, beforeAll, expect, it } from "vitest";
import { hasTestDatabase, testSql, createUser, cleanup } from "@/test/db-fixtures";
import { costLimits } from "../cost-limits";
import { monthInBerlin } from "../daily-count";
import { aiFillLimitReached, aiFillsThisMonth, beginPublishingExtraction, finishPublishingExtraction } from "../publishing-extraction-limit";

const db = hasTestDatabase ? testSql() : null;
const member = "itest_extraction";

beforeAll(async () => {
  if (db) {
    await cleanup(db);
    await createUser(db, member);
  }
});
afterAll(async () => {
  if (db) {
    await cleanup(db);
    await db.end();
  }
});

it.skipIf(!hasTestDatabase)("shares concurrent requests, completed drafts and limits through the database", async () => {
  const calls = await Promise.all([
    beginPublishingExtraction(member, "offer"),
    beginPublishingExtraction(member, "offer"),
  ]);
  expect(calls.map(({ state }) => state).sort()).toEqual(["limited", "started"]);
  const started = calls.find((attempt) => attempt.state === "started");
  if (!started) throw new Error("Missing extraction");
  const draft = { title: "Synthetic flat" };
  await finishPublishingExtraction(started.id, draft);
  expect(await beginPublishingExtraction(member, "offer")).toEqual({ state: "cached", draft });
  for (let index = 0; index < 4; index++) {
    const next = await beginPublishingExtraction(member, String(index));
    if (next.state !== "started") throw new Error("Extraction was limited early");
    await finishPublishingExtraction(next.id, null);
  }
  expect(await beginPublishingExtraction(member, "search")).toEqual({ state: "limited" });
});

it.skipIf(!hasTestDatabase)("reads a fixed number of texts a day for each member", async () => {
  const id = `itest_extraction_${Date.now()}`;
  await createUser(db!, id);
  for (let index = 0; index < costLimits.aiFillsPerMemberPerDay; index++) {
    const next = await beginPublishingExtraction(id, String(index));
    if (next.state !== "started") throw new Error("Extraction was limited early");
    await finishPublishingExtraction(next.id, { index });
    // As if a minute had passed.
    if (index < costLimits.aiFillsPerMemberPerDay - 1) await db!`DELETE FROM publishing_extractions WHERE publisher_id = ${id}`;
  }
  expect(await beginPublishingExtraction(id, "one more")).toEqual({ state: "limited-today" });
  // The same text again costs nothing.
  expect((await beginPublishingExtraction(id, String(costLimits.aiFillsPerMemberPerDay - 1))).state).toBe("cached");
  await db!`DELETE FROM support_rate_limits WHERE key LIKE 'day:%:ai-fills:%'`;
});

it("allows more texts in the launch month only", () => {
  expect(aiFillsThisMonth(new Date("2026-12-31T22:59:00Z"))).toBe(800);
  expect(aiFillsThisMonth(new Date("2026-12-31T23:00:00Z"))).toBe(1600);
  expect(aiFillsThisMonth(new Date("2027-01-31T23:00:00Z"))).toBe(800);
});

it.skipIf(!hasTestDatabase)("reads a fixed number of texts a month for the site and tells HQ", async () => {
  const id = `itest_extraction_month_${Date.now()}`;
  await createUser(db!, id);
  const key = `month:${monthInBerlin()}:ai-fills`;
  await db!`INSERT INTO support_rate_limits (key, count, expires_at) VALUES (${key}, ${aiFillsThisMonth() - 1}, now() + interval '1 day')
    ON CONFLICT (key) DO UPDATE SET count = excluded.count`;
  expect(await aiFillLimitReached()).toBeNull();
  const last = await beginPublishingExtraction(id, "last");
  if (last.state !== "started") throw new Error("Extraction was limited early");
  await finishPublishingExtraction(last.id, null);
  expect(await aiFillLimitReached()).toBe(aiFillsThisMonth());
  expect(await beginPublishingExtraction(id, "one more")).toEqual({ state: "limited-this-month" });
  await db!`DELETE FROM support_rate_limits WHERE key = ${key} OR key LIKE 'day:%:ai-fills:%'`;
});
