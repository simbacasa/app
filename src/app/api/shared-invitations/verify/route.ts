import { applicationFormOrigin } from "@/lib/application-form-origin";
import { after } from "next/server";
import { announceSharedInvitation, verifySharedInvitation } from "@/lib/shared-invitation-requests";

export async function POST(request: Request) {
  const origin = applicationFormOrigin(request);
  if (!origin) return new Response(null, { status: 403 });
  const token = (await request.formData().catch(() => null))?.get("token");
  const confirmed = typeof token === "string" ? await verifySharedInvitation(token).catch(() => null) : null;
  if (confirmed) after(() => announceSharedInvitation(confirmed));
  return Response.redirect(new URL(confirmed ? "/share/verify?result=sent" : "/share/verify?result=unavailable", origin), 303);
}
