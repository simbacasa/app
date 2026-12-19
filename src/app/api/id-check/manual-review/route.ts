import { applicationFormOrigin } from "@/lib/application-form-origin";
import { requestSandboxManualReview } from "@/lib/identity-sandbox-routing";
import { currentUser } from "@/lib/session";

export async function POST(request: Request) {
  const origin = applicationFormOrigin(request);
  const user = origin ? await currentUser() : null;
  if (!user || !origin || !await requestSandboxManualReview(user.id)) return new Response(null, { status: 403 });
  const target = new URL("/verify", origin);
  if ((await request.formData()).get("lang") === "de") target.searchParams.set("lang", "de");
  return Response.redirect(target, 303);
}
