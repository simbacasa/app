import { after } from "next/server";
import { onApplicationSubmitted } from "@/lib/bot";
import { ID_UPLOAD_UNAVAILABLE, idPhotoUploadsAvailable, IdStorageUnavailableError } from "@/lib/id-photo-storage";
import { z } from "zod";
import { submitIdCheck } from "@/lib/id-check";
import { requireIdentityApplicant, authErrorResponse } from "@/lib/session";

const schema = z.object({ docKey: z.string(), selfieKey: z.string(), next: z.string().max(2000).optional() });

/** Send an ID photo and a selfie for an admin to check. */
export async function POST(request: Request) {
  try {
    const user = await requireIdentityApplicant();
    if (!idPhotoUploadsAvailable()) return Response.json({ error: ID_UPLOAD_UNAVAILABLE }, { status: 503 });
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) return Response.json({ error: "Upload both photos." }, { status: 400 });
    const outcome = await submitIdCheck(user, parsed.data.docKey, parsed.data.selfieKey, parsed.data.next);
    if (!outcome.ok) return Response.json({ error: outcome.message }, { status: 409 });
    if (user.memberStatus === "pending") after(() => onApplicationSubmitted(user.id));
    return Response.json({ ok: true });
  } catch (error) {
    if (error instanceof IdStorageUnavailableError) {
      return Response.json({ error: ID_UPLOAD_UNAVAILABLE }, { status: 503 });
    }
    return authErrorResponse(error) ?? Response.json(
      { error: "Couldn't send that." }, { status: 500 },
    );
  }
}
