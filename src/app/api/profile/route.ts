import { eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { profileSchema } from "@/lib/validation";
import { requireUser, authErrorResponse } from "@/lib/session";
import { photoUrl } from "@/lib/photos";
import { deleteAccount } from "@/lib/account-deletion";
import { normaliseSocialLink } from "@/lib/social-link";

export async function PUT(request: Request) {
  try {
    const user = await requireUser();
    const parsed = profileSchema.safeParse(await request.json());
    if (!parsed.success) {
      return Response.json(
        { error: parsed.error.issues[0]?.message ?? "Check that and try again." },
        { status: 400 },
      );
    }

    const { name, bio, avatarKey, socialUrl, profileAnswers } = parsed.data;
    const social = socialUrl === undefined ? undefined : normaliseSocialLink(socialUrl);
    if (social && "error" in social) return Response.json({ error: social.error }, { status: 400 });
    await getDb().update(users).set({
      ...(name !== undefined ? { name: name || null } : {}),
      ...(bio !== undefined ? { bio: bio || null } : {}),
      ...(avatarKey !== undefined ? { image: avatarKey ? photoUrl(avatarKey) : null } : {}),
      ...(social ? { socialUrl: social.url } : {}),
      ...(profileAnswers ? {
        profileAnswers: sql`${users.profileAnswers} || ${JSON.stringify(profileAnswers)}::jsonb`,
      } : {}),
      updatedAt: new Date(),
    }).where(eq(users.id, user.id));

    return Response.json({ ok: true });
  } catch (error) {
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
