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
      const cents = monthlyContributionCents(body.amount);
      if (cents === null) return Response.json({ code: "amountError" }, { status: 400 });
      return Response.json(await manageRecurringMembership(user.id, { kind, cents }));
    }
    if (kind !== "portal" && kind !== "cancel" && kind !== "reactivate") {
      return Response.json({ code: "invalid" }, { status: 400 });
    }
    const result = await manageRecurringMembership(user.id, { kind });
    if (kind === "cancel") after(() => sendMembershipMail(new Date(), user.id));
    return Response.json(result);
  } catch (error) {
    if (error instanceof BillingConflict) return Response.json({ code: error.message }, { status: 409 });
    return authErrorResponse(error) ?? Response.json({ code: "unavailable" }, { status: 502 });
  }
}
