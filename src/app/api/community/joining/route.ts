import { onboardingReturnPath } from "@/lib/onboarding-return";
import { applicationFormOrigin } from "@/lib/application-form-origin";
import { beginJoiningCheckout, JoiningCheckoutError } from "@/lib/community-joining";
import { requireUser, authErrorResponse } from "@/lib/session";

export async function POST(request: Request) {
  const origin = applicationFormOrigin(request);
  if (!origin) return new Response(null, { status: 403 });
  let locale = "en";
  let next: string | null = null;
  try {
    const user = await requireUser();
    const form = await request.formData();
    locale = form.get("lang") === "de" ? "de" : "en";
    next = onboardingReturnPath(String(form.get("next") ?? ""));
    const url = await beginJoiningCheckout(user.id, locale === "de" ? "de" : "en", next);
    return Response.redirect(url, 303);
  } catch (error) {
    const auth = authErrorResponse(error);
    if (auth) return auth;
    const code = error instanceof JoiningCheckoutError ? error.message : "unavailable";
    const target = new URL("/join/activate", origin);
    target.searchParams.set("status", code);
    if (next) target.searchParams.set("next", next);
    if (locale === "de") target.searchParams.set("lang", "de");
    return Response.redirect(target, 303);
  }
}
