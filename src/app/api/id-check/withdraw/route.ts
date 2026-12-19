import { applicationFormOrigin } from "@/lib/application-form-origin";
import { withdrawPendingIdentityEvidence } from "@/lib/id-check";
import { currentUser } from "@/lib/session";

export async function POST(request: Request) {
  const origin = applicationFormOrigin(request);
  if (!origin) return new Response(null, { status: 403 });
  const user = await currentUser();
  if (!user) return new Response(null, { status: 401 });
  const de = (await request.formData()).get("lang") === "de";
  await withdrawPendingIdentityEvidence(user.id);
  return Response.redirect(new URL(de ? "/verify?lang=de" : "/verify", origin), 303);
}
