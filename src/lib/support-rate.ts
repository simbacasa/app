import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import { lt, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { supportRateLimits } from "@/db/schema";

export async function allowSupportSubmission(request: Request, identity: string, scope: "contact" | "report" | "invitation-request") {
  const hour = Math.floor(Date.now() / 3_600_000);
  const expiresAt = new Date((hour + 1) * 3_600_000);
  const forwardedIp = process.env.VERCEL ? request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() : undefined;
  const secret = process.env.BETTER_AUTH_SECRET;
  const limits = [{ label: identity, max: 5 }];
  if (forwardedIp && isIP(forwardedIp)) limits.push({ label: `source:${forwardedIp}`, max: 25 });
  // A shared ceiling still applies when a trusted ingress address is unavailable.
  limits.push({ label: "total", max: 300 });
  if (!secret) return false;

  for (const { label, max } of limits) {
    const key = createHmac("sha256", secret).update(`support:${scope}:${hour}:${label}`).digest("hex");
    const [claimed] = await getDb().insert(supportRateLimits).values({ key, count: 1, expiresAt })
      .onConflictDoUpdate({ target: supportRateLimits.key, set: { count: sql`${supportRateLimits.count} + 1` },
        setWhere: lt(supportRateLimits.count, max) }).returning({ key: supportRateLimits.key });
    if (!claimed) return false;
  }
  return true;
}

export async function pruneSupportRateLimits() {
  await getDb().delete(supportRateLimits).where(lt(supportRateLimits.expiresAt, new Date()));
}
