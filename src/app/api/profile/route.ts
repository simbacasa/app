import { PROFILE_ANSWER_LIMIT_MESSAGE, PROFILE_ANSWER_MAX, PROFILE_BIO_LIMIT_MESSAGE, PROFILE_BIO_MAX, profileTextLength } from "@/lib/profile-text";
import { displayNameError } from "@/lib/display-name";
import { validAvatarPhoto } from "@/lib/photo-validation";
import { eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { users, type User } from "@/db/schema";
import { profileSchema } from "@/lib/validation";
import { requireUser, authErrorResponse } from "@/lib/session";
import { profilePortraitImage } from "@/lib/profile-portrait-image";
import { deleteAccount } from "@/lib/account-deletion";
import { normaliseSocialLink } from "@/lib/social-link";
import { createUploadUrl, deletePhoto, photoKey } from "@/lib/photos";

export async function PUT(request: Request) {
  let uploadedKey: string | undefined;
  let pendingProfile: { userId: string; image: string } | undefined;
  try {
    const user = await requireUser();
    const multipart = request.headers.get("content-type")?.startsWith("multipart/form-data");
    if (multipart && Number(request.headers.get("content-length")) > 550 * 1024) {
      return Response.json({ error: "That profile photograph is too large." }, { status: 413 });
    }
    const form = multipart ? await request.formData() : null;
    const parsed = profileSchema.safeParse(form ? JSON.parse(String(form.get("profile"))) : await request.json());
    if (!parsed.success) {
      return Response.json(
        { error: parsed.error.issues[0]?.message ?? "Check that and try again." },
        { status: 400 },
      );
    }

    const { name, bio, socialUrl, profileAnswers, profileSticker } = parsed.data;
    const nameError = name === undefined ? null : displayNameError(name, user.name);
    if (nameError) return Response.json({ error: nameError }, { status: 400 });
    const changedBio = bio !== undefined && bio !== (user.bio ?? "").trim();
    const changedAnswers = Object.fromEntries(Object.entries(profileAnswers ?? {})
      .filter(([key, answer]) => answer !== (user.profileAnswers?.[key as keyof User["profileAnswers"]] ?? "").trim()));
    if (changedBio && profileTextLength(bio) > PROFILE_BIO_MAX) {
      return Response.json({ error: PROFILE_BIO_LIMIT_MESSAGE }, { status: 400 });
    }
    if (Object.values(changedAnswers).some(answer => profileTextLength(answer) > PROFILE_ANSWER_MAX)) {
      return Response.json({ error: PROFILE_ANSWER_LIMIT_MESSAGE }, { status: 400 });
    }

    let image = profilePortraitImage(parsed.data);
    const social = socialUrl === undefined ? undefined : normaliseSocialLink(socialUrl);
    if (social && "error" in social) return Response.json({ error: social.error }, { status: 400 });
    if (form) {
      const photo = form.get("photo");
      if (!(photo instanceof File) || photo.type !== "image/jpeg" || photo.size < 4 || photo.size > 512 * 1024) {
        return Response.json({ error: "Choose a valid profile photograph." }, { status: 400 });
      }
      if (!await validAvatarPhoto(photo)) {
        return Response.json({ error: "Choose a valid square profile photograph." }, { status: 400 });
      }
      const key = photoKey(0, "image/jpeg").replace("listings/0/", "avatars/");
      const signed = await createUploadUrl(key, "image/jpeg");
      uploadedKey = key;
      const response = await fetch(signed.uploadUrl, { method: "PUT", headers: { "Content-Type": "image/jpeg" }, body: photo });
      if (!response.ok) throw new Error("Avatar upload failed");
      image = profilePortraitImage({ avatarKey: key });
    }
    if (uploadedKey && image) pendingProfile = { userId: user.id, image };
    const [saved] = await getDb().update(users).set({
      ...(name !== undefined && name !== user.name?.trim() ? { name } : {}),
      ...(changedBio ? { bio: bio || null } : {}),
      ...(image !== undefined ? { image } : {}),
      ...(profileSticker ? { profileSticker } : {}),
      ...(social ? { socialUrl: social.url } : {}),
      ...(Object.keys(changedAnswers).length ? {
        profileAnswers: sql`${users.profileAnswers} || ${JSON.stringify(changedAnswers)}::jsonb`,
      } : {}),
      updatedAt: new Date(),
    }).where(eq(users.id, user.id)).returning({ id: users.id });
    if (!saved) throw new Error("Profile could not be updated");

    return Response.json({ ok: true });
  } catch (error) {
    if (uploadedKey) {
      try {
        // A lost database response can still mean the update committed.
        const [profile] = pendingProfile
          ? await getDb().select({ image: users.image }).from(users).where(eq(users.id, pendingProfile.userId))
          : [];
        if (!pendingProfile || profile?.image !== pendingProfile.image) await deletePhoto(uploadedKey);
      } catch {
        console.error("Could not verify or remove an incomplete profile photo upload.");
      }
    }
    return authErrorResponse(error) ?? Response.json(
      { error: "Couldn't save that." }, { status: 500 },
    );
  }
}

/**
 * Delete the account and everything attached to it, including group posts
 * and stored files outside the database. See src/lib/account-deletion.ts.
 */
export async function DELETE() {
  try {
    const user = await requireUser();
    const report = await deleteAccount(user.id);
    return Response.json({ ok: report.deleted });
  } catch (error) {
    return authErrorResponse(error) ?? Response.json(
      { error: "Couldn't delete that." }, { status: 500 },
    );
  }
}
