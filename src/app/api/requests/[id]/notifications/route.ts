import { and, eq } from "drizzle-orm";
import { housingRequests } from "@/db/schema";
import { searchAlertFields, searchAlertPreference, searchAlertPreferenceAllowed, searchAlertsEnabled } from "@/lib/search-alert-settings";
import { withPostOwnerLock } from "@/lib/post-limits";
import { authErrorResponse, requireUser } from "@/lib/session";

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!searchAlertsEnabled()) return new Response(null, { status: 404 });
  try {
    const user = await requireUser();
    const id = Number((await params).id);
    const parsed = searchAlertPreference.safeParse(await request.json().catch(() => null));
    if (!Number.isSafeInteger(id) || id < 1 || id > 2_147_483_647 || !parsed.success) {
      return Response.json({ error: "Choose a notification preference." }, { status: 400 });
    }
    const { mode, transport } = parsed.data;
    if (!searchAlertPreferenceAllowed(user, mode, transport)) {
      return Response.json({ error: "Choose an available delivery channel." }, { status: 400 });
    }
    const found = await withPostOwnerLock(user.id, async tx => {
      const ownedSearch = and(eq(housingRequests.id, id), eq(housingRequests.seekerId, user.id));
      const [current] = await tx.select({
        mode: housingRequests.matchNotificationMode,
        transport: housingRequests.matchNotificationTransport,
      }).from(housingRequests).where(ownedSearch);
      if (!current) return false;
      if (mode !== current.mode || transport !== current.transport) {
        await tx.update(housingRequests).set(searchAlertFields(mode, transport)).where(ownedSearch);
      }
      return true;
    });
    return found ? Response.json({ mode, transport }) : Response.json({ error: "Search not found." }, { status: 404 });
  } catch (error) {
    return authErrorResponse(error) ?? Response.json({ error: "Couldn’t save your preference." }, { status: 500 });
  }
}
