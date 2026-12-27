import { expect, it } from "vitest";
import { sql } from "drizzle-orm";
import { hasTestDatabase } from "@/test/db-fixtures";
import { getDb, getServiceDb } from "@/db";

it.skipIf(!hasTestDatabase || Number(process.env.DATABASE_POOL_MAX) === 1)("answers pages while other work waits on a service", async () => {
  let answer = () => {};
  const service = new Promise<void>(resolve => { answer = resolve; });
  const waiting = Array.from({ length: 25 }, () => getServiceDb().transaction(async tx => {
    await tx.execute(sql`SELECT 1`);
    await service;
  }));
  try {
    const page = getDb().execute(sql`SELECT 1`).then(() => "answered");
    const late = new Promise(resolve => setTimeout(resolve, 5_000, "late"));
    expect(await Promise.race([page, late])).toBe("answered");
  } finally {
    answer();
    await Promise.all(waiting);
  }
});
