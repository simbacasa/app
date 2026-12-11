import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { housingRequests } from "@/db/schema";
import { matchNotificationModes } from "@/lib/match-notification-preference";
import { withPostOwnerLock } from "@/lib/post-limits";
import { authErrorResponse, requireUser } from "@/lib/session";

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const id = Number((await params).id);
    const parsed = z.object({ mode: z.enum(matchNotificationModes) }).safeParse(await request.json().catch(() => null));
    if (!Number.isSafeInteger(id) || id < 1 || !parsed.success) {
      return Response.json({ error: "Choose a notification preference." }, { status: 400 });
    }
    const { mode } = parsed.data;
    const updated = await withPostOwnerLock(user.id, async (tx) => tx.update(housingRequests).set({
      matchNotificationMode: mode,
      matchNotificationSince: mode === "off" ? null :
        sql`coalesce(${housingRequests.matchNotificationSince}, ${Date.now()})`,
    }).where(and(eq(housingRequests.id, id), eq(housingRequests.seekerId, user.id)))
      .returning({ id: housingRequests.id }));
    return updated.length ? Response.json({ mode }) : Response.json({ error: "Search not found." }, { status: 404 });
  } catch (error) {
    return authErrorResponse(error) ?? Response.json({ error: "Couldn’t save your preference." }, { status: 500 });
  }
}
