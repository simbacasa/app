import { applicationFormOrigin } from "@/lib/application-form-origin";
import { after } from "next/server";
import { announceSharedInvitation, verifySharedInvitation } from "@/lib/shared-invitation-requests";

export async function POST(request: Request) {
  // A no-referrer document can submit an HTML form with an opaque Origin.
  // The token is the credential, and cross-site browser submissions stay blocked.
  const sameOriginForm = request.headers.get("sec-fetch-site") === "same-origin";
  const origin = applicationFormOrigin(request)
    ?? (sameOriginForm ? new URL(process.env.BETTER_AUTH_URL || request.url).origin : null);
  if (!origin) return new Response(null, { status: 403 });
  const token = (await request.formData().catch(() => null))?.get("token");
  const confirmed = typeof token === "string" ? await verifySharedInvitation(token).catch(() => null) : null;
  if (confirmed) after(() => announceSharedInvitation(confirmed));
  return Response.redirect(new URL(confirmed ? "/share/verify?result=sent" : "/share/verify?result=unavailable", origin), 303);
}
