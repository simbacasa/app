import { applicationFormOrigin } from "@/lib/application-form-origin";
import { answerApplicationInformation } from "@/lib/application-followup";
import { requireUser, authErrorResponse } from "@/lib/session";

export async function POST(request: Request) {
  const origin = applicationFormOrigin(request);
  if (!origin) return new Response(null, { status: 403 });
  try {
    const user = await requireUser();
    const form = await request.formData();
    const requestedAt = form.get("requestedAt");
    const answer = form.get("answer");
    const saved = typeof requestedAt === "string" && typeof answer === "string"
      && await answerApplicationInformation(user.id, new Date(requestedAt), answer);
    const target = new URL(form.get("returnTo") === "join" ? "/join" : "/verify", origin);
    if (form.get("lang") === "de") target.searchParams.set("lang", "de");
    if (!saved) target.searchParams.set("followup", "retry");
    return Response.redirect(target, 303);
  } catch (error) {
    return authErrorResponse(error) ?? new Response(null, { status: 500 });
  }
}
