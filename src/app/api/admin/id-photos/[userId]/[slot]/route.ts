import { requireHqAdmin, requireHqIdentityAccess } from "@/lib/hq-session";
import { readPendingIdPhoto } from "@/lib/id-check";
import { IdStorageUnavailableError } from "@/lib/id-photo-storage";
import { authErrorResponse } from "@/lib/session";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ userId: string; slot: string }> },
) {
  try {
    const admin = await requireHqAdmin();
    requireHqIdentityAccess(admin);
    const { userId, slot } = await params;
    if (slot !== "doc" && slot !== "selfie") return new Response(null, { status: 404 });
    const photo = await readPendingIdPhoto(admin.id, userId, slot, admin.lane === "local");
    if (!photo) return new Response(null, { status: 404 });
    return new Response(photo.body, { headers: {
      "Content-Type": photo.contentType,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Cross-Origin-Resource-Policy": "same-origin",
      "Referrer-Policy": "no-referrer",
    } });
  } catch (error) {
    return authErrorResponse(error) ?? new Response(null, {
      status: error instanceof IdStorageUnavailableError ? 503 : 500,
      headers: { "Cache-Control": "private, no-store" },
    });
  }
}
