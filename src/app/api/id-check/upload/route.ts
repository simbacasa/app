import { isLocalIdPhotoKey, isOwnIdCheckKey } from "@/lib/photos";
import { ID_UPLOAD_UNAVAILABLE, idPhotoContentType, localIdStoreEnabled, writeLocalIdPhoto } from "@/lib/id-photo-storage";
import { authErrorResponse, requireIdentityApplicant } from "@/lib/session";

/** Development-only, write-only endpoint for the private disk store. */
export async function PUT(request: Request) {
  if (!localIdStoreEnabled()) return new Response(null, { status: 404 });
  try {
    const user = await requireIdentityApplicant();
    const key = new URL(request.url).searchParams.get("key") ?? "";
    if (!isLocalIdPhotoKey(key) || !isOwnIdCheckKey(user.id, key)) {
      return Response.json({ error: "Unknown upload." }, { status: 404 });
    }
    if (request.headers.get("content-type") !== idPhotoContentType(key)) {
      return Response.json({ error: "Unexpected photo format." }, { status: 400 });
    }
    if (!(await writeLocalIdPhoto(key, request))) {
      return Response.json({ error: "Choose an image within the upload size limit." }, { status: 413 });
    }
    return new Response(null, { status: 204 });
  } catch (error) {
    return authErrorResponse(error) ?? Response.json({ error: ID_UPLOAD_UNAVAILABLE }, { status: 503 });
  }
}
