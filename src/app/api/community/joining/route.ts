import { onboardingReturnPath } from "@/lib/onboarding-return";
import { applicationFormOrigin } from "@/lib/application-form-origin";
import { after } from "next/server";
import { onCommunityActivated } from "@/lib/bot";
import { activateWaivedCommunityAccount, beginJoiningCheckout, JOINING_CENTS, JoiningCheckoutError, parseJoiningAmount } from "@/lib/community-joining";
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
    // No amount field (older pages) means the suggested €5.
    const cents = form.has("amount") ? parseJoiningAmount(form.get("amount")) : JOINING_CENTS;
    if (cents === null) throw new JoiningCheckoutError("amount");
    if (form.get("intent") === "free" || cents === 0) {
      const activated = await activateWaivedCommunityAccount(user.id);
      if (activated) after(() => onCommunityActivated(user.id));
      const target = new URL("/join/activate", origin);
      if (next) target.searchParams.set("next", next);
      if (locale === "de") target.searchParams.set("lang", "de");
      return Response.redirect(target, 303);
    }
    const url = await beginJoiningCheckout(user.id, locale === "de" ? "de" : "en", next, cents);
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
