import { afterAll, beforeAll, expect, it } from "vitest";
import { hasTestDatabase, testSql, createUser, cleanup } from "@/test/db-fixtures";
import { beginPublishingExtraction, finishPublishingExtraction } from "../publishing-extraction-limit";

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
