import { after } from "next/server";
import { membershipPaymentsEnabled } from "@/lib/membership-contract";
import { stripe } from "@/lib/stripe-membership";
import { applicationFormOrigin } from "@/lib/application-form-origin";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { membershipBilling, users } from "@/db/schema";
import { authErrorResponse, requireUser } from "@/lib/session";

export async function POST(request: Request) {
  try {
    if (!request.headers.get("content-type")?.startsWith("application/json")) return new Response(null, { status: 415 });
    if (!applicationFormOrigin(request)) return new Response(null, { status: 403 });
    const user = await requireUser();
    const { language } = await request.json().catch(() => ({}));
    if (language !== "de" && language !== "en") return new Response(null, { status: 400 });
    await getDb().update(users).set({ websiteLanguage: language }).where(eq(users.id, user.id));
    if (membershipPaymentsEnabled()) after(async () => {
      try {
        const [billing] = await getDb().select({ customerId: membershipBilling.customerId })
          .from(membershipBilling).where(eq(membershipBilling.userId, user.id));
        if (billing?.customerId) await stripe().customers.update(billing.customerId, { preferred_locales: [language] });
      } catch {
        console.warn("Could not sync the saved email language to Stripe.");
      }
    });
    return new Response(null, { status: 204 });
  } catch (error) {
    return authErrorResponse(error) ?? new Response(null, { status: 500 });
  }
}
