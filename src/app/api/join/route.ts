import { z } from "zod";
import { joinSchema } from "@/lib/validation";
import { acceptHouseRules, checkCommunityAccess, finishOnboarding, saveOnboardingProfile } from "@/lib/onboarding";
import { requireUser, authErrorResponse } from "@/lib/session";

const actionSchema = z.discriminatedUnion("step", [
  joinSchema.extend({ step: z.literal("profile") }),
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
    const outcome = await (input.step === "profile" ? saveOnboardingProfile(user, input.code, input)
      : input.step === "rules" ? acceptHouseRules(user, input.code)
      : input.step === "check-group" ? (input.code && user.houseRulesAcceptedAt ? acceptHouseRules(user, input.code) : checkCommunityAccess(user))
      : finishOnboarding(user));
    if (!outcome.ok) return Response.json({ error: outcome.message }, { status: 409 });
    return Response.json({ ok: true });
  } catch (error) {
    return authErrorResponse(error) ?? Response.json({ error: "Couldn’t save that. Try again." }, { status: 500 });
  }
}
