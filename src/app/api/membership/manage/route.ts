import { dispatchMembershipNotices } from "@/lib/telegram-membership";
import { after } from "next/server";
import { sendMembershipMail } from "@/lib/membership-mail";
import { authErrorResponse, requireUser } from "@/lib/session";
import { monthlyContributionCents } from "@/lib/membership-contribution";
import { BillingConflict, manageRecurringMembership } from "@/lib/membership-renewal";

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const body = await request.json().catch(() => null);
    const kind = body?.kind;
    if (kind === "amount") {
      const { interval } = body;
      if (interval !== undefined && interval !== "month" && interval !== "year") return Response.json({ code: "amountError" }, { status: 400 });
      const cents = monthlyContributionCents(body.amount);
      if (cents === null) return Response.json({ code: "amountError" }, { status: 400 });
      const submitted = body.consent;
      const consent = typeof submitted?.version === "string" && typeof submitted.renewalAt === "string"
        && Number.isSafeInteger(submitted.amountCents)
        && (submitted.locale === "en" || submitted.locale === "de") ? submitted : undefined;
      return Response.json(await manageRecurringMembership(user.id, { kind, cents, interval, consent }));
    }
    if (kind !== "portal" && kind !== "cancel" && kind !== "reactivate") {
      return Response.json({ code: "invalid" }, { status: 400 });
    }
    const result = await manageRecurringMembership(user.id, { kind });
    if (kind !== "portal") after(async () => {
      // The notices queue the emails, so they go first.
      await dispatchMembershipNotices(user.id);
      await sendMembershipMail(new Date(), user.id);
    });
    return Response.json(result);
  } catch (error) {
    if (error instanceof BillingConflict) return Response.json({ code: error.message }, { status: 409 });
    return authErrorResponse(error) ?? Response.json({ code: "unavailable" }, { status: 502 });
  }
}
