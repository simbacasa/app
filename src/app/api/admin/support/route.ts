import { readSupportBody } from "@/lib/support-request-body";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { reports, supportRequests } from "@/db/schema";
import { requireHqWrite } from "@/lib/hq-session";
import { authErrorResponse } from "@/lib/session";
import { supportStatuses } from "@/lib/support-topics";

const fields = { status: z.enum(supportStatuses), notes: z.string().trim().max(2000) };
const schema = z.discriminatedUnion("kind", [
  z.object({ ...fields, kind: z.literal("contact"), id: z.uuid() }),
  z.object({ ...fields, kind: z.literal("report"), id: z.number().int().min(1).max(2_147_483_647) }),
]);

export async function POST(request: Request) {
  try {
    await requireHqWrite(true);
    const parsed = schema.safeParse(await readSupportBody(request));
    if (!parsed.success) return Response.json({ error: "Invalid status or note." }, { status: 400 });
    const input = parsed.data;
    const db = getDb();
    if (input.kind === "contact") {
      const [saved] = await db.update(supportRequests).set({
        status: input.status, notes: input.notes,
        // Saving a note later doesn't restart the time we keep a solved message.
        resolvedAt: input.status === "resolved" ? sql`coalesce(${supportRequests.resolvedAt}, now())` : null,
      })
        .where(eq(supportRequests.id, input.id)).returning({ id: supportRequests.id });
      if (!saved) return Response.json({ error: "Request not found." }, { status: 404 });
    } else {
      const changes = input.status === "resolved"
        ? { internalNotes: input.notes, inProgress: false }
        : { internalNotes: input.notes, inProgress: input.status === "in-progress" };
      // Existing moderation actions own the final report status and its audit trail.
      const [saved] = await db.update(reports).set(changes)
        .where(and(eq(reports.id, input.id), eq(reports.status, input.status === "resolved" ? "actioned" : "open")))
        .returning({ id: reports.id });
      if (!saved && input.status === "resolved") {
        const [dismissed] = await db.update(reports).set(changes)
          .where(and(eq(reports.id, input.id), eq(reports.status, "dismissed"))).returning({ id: reports.id });
        if (!dismissed) return Response.json({ error: "Resolve this report through its moderation actions." }, { status: 409 });
      } else if (!saved) return Response.json({ error: "This report has already been handled or is unavailable." }, { status: 409 });
    }
    return Response.json({ ok: true });
  } catch (error) {
    return authErrorResponse(error) ?? Response.json({ error: "Couldn’t save." }, { status: 500 });
  }
}
