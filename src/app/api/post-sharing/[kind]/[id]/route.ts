import { authErrorResponse, requireActivatedMember } from "@/lib/session";
import { parseSharedPostKind, setPublicSharing } from "@/lib/shared-posts";

/** The owner chooses who can open the link to their post. */
export async function PUT(request: Request, { params }: { params: Promise<{ kind: string; id: string }> }) {
  try {
    const user = await requireActivatedMember();
    const { kind: rawKind, id: rawId } = await params;
    const kind = parseSharedPostKind(rawKind);
    const id = Number(rawId);
    const body = await request.json().catch(() => null) as { isPublic?: unknown } | null;
    if (typeof body?.isPublic !== "boolean") return Response.json({ error: "Choose who can open the link." }, { status: 400 });
    if (!kind || !/^\d+$/.test(rawId) || id > 2_147_483_647 || !await setPublicSharing(kind, id, user.id, body.isPublic)) {
      return Response.json({ error: "Not found." }, { status: 404 });
    }
    return Response.json({ isPublic: body.isPublic });
  } catch (error) {
    return authErrorResponse(error) ?? Response.json({ error: "Couldn’t change that. Please try again." }, { status: 500 });
  }
}
