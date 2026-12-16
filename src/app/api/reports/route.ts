import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { housingRequests, listings, reports } from "@/db/schema";
import { reportSchema } from "@/lib/validation";
import { requireUser, authErrorResponse } from "@/lib/session";

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const parsed = reportSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return Response.json({ error: "Invalid report." }, { status: 400 });

    const { kind, listingId, category, details } = parsed.data;
    const db = getDb();
    const [post] = kind === "offer"
      ? await db.select({ id: listings.id }).from(listings).where(eq(listings.id, listingId))
      : await db.select({ id: housingRequests.id }).from(housingRequests).where(eq(housingRequests.id, listingId));
    if (!post) return Response.json({ error: "Unknown posting." }, { status: 404 });

    await db.insert(reports).values({
      reporterId: user.id,
      listingId: kind === "offer" ? listingId : null,
      requestId: kind === "search" ? listingId : null,
      category,
      reason: details,
      createdAt: Date.now(),
    }).onConflictDoNothing({
      target: [reports.reporterId, kind === "offer" ? reports.listingId : reports.requestId],
    });

    return Response.json({ ok: true });
  } catch (error) {
    return authErrorResponse(error) ?? Response.json({ error: "Something went wrong." }, { status: 500 });
  }
}
