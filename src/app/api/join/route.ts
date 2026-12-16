import { after } from "next/server";
import { sendAccountEmailLink } from "@/lib/account-email";
import { communityApplicationSchema, submitCommunityApplication } from "@/lib/community-application";
import { z } from "zod";
import { joinSchema } from "@/lib/validation";
import { acceptHouseRules, checkCommunityAccess, finishOnboarding } from "@/lib/onboarding";
import { requireUser, authErrorResponse } from "@/lib/session";

const actionSchema = z.discriminatedUnion("step", [
  communityApplicationSchema.extend({ step: z.literal("application") }),
  z.object({ step: z.literal("rules"), accepted: z.literal(true), code: joinSchema.shape.code }),
  z.object({ step: z.literal("check-group"), code: joinSchema.shape.code }),
  z.object({ step: z.literal("complete") }),
]);

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const parsed = actionSchema.safeParse(await request.json());
    if (!parsed.success) {
      return Response.json({ error: parsed.error.issues[0]?.message ?? "Check that and try again." }, { status: 400 });
    }

    const input = parsed.data;
    if (input.step === "application") {
      const result = await submitCommunityApplication(user, input);
      if (result.status !== "submitted") return Response.json({ code: result.status }, { status: 409 });
      if (result.delivery.status === "send") {
        const { email, token } = result.delivery;
        after(() => sendAccountEmailLink(email, token, input.de === true));
      }
      return Response.json({ ok: true });
    }
    const outcome = await (input.step === "rules" ? acceptHouseRules(user, input.code)
      : input.step === "check-group" ? checkCommunityAccess(user, input.code, true)
      : finishOnboarding(user));
    if (!outcome.ok) return Response.json({ error: outcome.message }, { status: 409 });
    return Response.json({ ok: true });
  } catch (error) {
    return authErrorResponse(error) ?? Response.json({ error: "Couldn’t save that. Try again." }, { status: 500 });
  }
}
