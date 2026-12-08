import { createIdPhotoUpload, ID_UPLOAD_UNAVAILABLE, IdStorageUnavailableError } from "@/lib/id-photo-storage";
import { createUploadUrl, photoKey, isAllowedPhotoType } from "@/lib/photos";
import { requireContactableUser, requireIdentityApplicant, requireUser, authErrorResponse } from "@/lib/session";

export async function POST(request: Request) {
  try {
    const { contentType, purpose } = (await request.json()) as {
      contentType?: string; purpose?: "listing" | "avatar" | "id-check";
    };
    // Anyone signed in may set a profile photo, even before they're approved:
    // admins look at the profile when deciding. Listing photos need a member.
    const user = purpose === "avatar" ? await requireUser()
      : purpose === "id-check" ? await requireIdentityApplicant() : await requireContactableUser();

    if (!contentType || !isAllowedPhotoType(contentType)) {
      return Response.json({ error: "Only JPEG, PNG or WebP images." }, { status: 400 });
    }

    // ID photos and selfies go to the private bucket, never the public one,
    // under a key that names who they were issued to.
    if (purpose === "id-check") {
      return Response.json(await createIdPhotoUpload(user.id, contentType));
    }

    // Keyed by a random id rather than a listing id: the listing may not exist
    // yet when photos are uploaded during creation.
    const key = photoKey(0, contentType)
      .replace("listings/0/", purpose === "avatar" ? "avatars/" : "uploads/");
    return Response.json(await createUploadUrl(key, contentType));
  } catch (error) {
    if (error instanceof IdStorageUnavailableError) {
      return Response.json({ error: ID_UPLOAD_UNAVAILABLE }, { status: 503 });
    }
    return authErrorResponse(error) ?? Response.json(
      { error: "Couldn't prepare the upload." }, { status: 500 },
    );
  }
}
