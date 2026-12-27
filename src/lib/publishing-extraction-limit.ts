import { createHash } from "node:crypto";
import { and, eq, gt, lte, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { publishingExtractions as extractions } from "@/db/schema";
import { costLimits } from "./cost-limits";
import { addThisMonth, addToday, countThisMonth, monthInBerlin } from "./daily-count";

const WINDOW_MS = 60_000;
const REQUESTS_PER_WINDOW = 5;
const SITE = "ai-fills";

export function aiFillsThisMonth(now = new Date()) {
  const { usual, launch } = costLimits.aiFillsPerMonth;
  return monthInBerlin(now) === launch.month ? launch.total : usual;
}

/** For HQ: this month's limit once it is used up. */
export async function aiFillLimitReached(now = new Date()) {
  const limit = aiFillsThisMonth(now);
  return await countThisMonth(getDb(), SITE, now) >= limit ? limit : null;
}

export async function beginPublishingExtraction(publisherId: string, fingerprint: string) {
  return getDb().transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('publishing_extraction'), hashtext(${publisherId}))`);
    const now = new Date();
    const publisher = eq(extractions.publisherId, publisherId);
    await tx.delete(extractions).where(and(publisher, lte(extractions.expiresAt, now)));
    const recent = await tx.select().from(extractions).where(and(publisher, gt(extractions.expiresAt, now)));
    const cached = recent.find((attempt) => attempt.fingerprint === fingerprint && attempt.draft !== null);
    if (cached) return { state: "cached", draft: cached.draft } as const;
    if (recent.some((attempt) => attempt.pending) || recent.length >= REQUESTS_PER_WINDOW) {
      return { state: "limited" } as const;
    }
    const member = createHash("sha256").update(publisherId).digest("hex");
    if (!await addToday(tx, `ai-fills:${member}`, costLimits.aiFillsPerMemberPerDay, now)) return { state: "limited-today" } as const;
    if (!await addThisMonth(tx, SITE, aiFillsThisMonth(now), now)) return { state: "limited-this-month" } as const;
    const [attempt] = await tx.insert(extractions).values({
      publisherId, fingerprint, expiresAt: new Date(now.getTime() + WINDOW_MS),
    }).returning({ id: extractions.id });
    return { state: "started", id: attempt.id } as const;
  });
}

export function extractionFingerprint(kind: string, redactedPost: string): string {
  return createHash("sha256").update("coarse-location-v2\0").update(kind).update("\0").update(redactedPost).digest("hex");
}

export async function finishPublishingExtraction(id: number, draft: unknown) {
  await getDb().update(extractions).set({ pending: false, draft }).where(eq(extractions.id, id));
}

export async function prunePublishingExtractions() {
  await getDb().delete(extractions).where(lte(extractions.expiresAt, new Date()));
}
