import { after } from "next/server";
import { sendAccountEmailLink } from "@/lib/account-email";
import { applicationJourneyDraftSchema, communityApplicationSchema, littleThingSchema, saveCommunityApplicationDraft, submitCommunityApplication } from "@/lib/community-application";
import { z } from "zod";
import { joinSchema } from "@/lib/validation";
import { acceptHouseRules, finishOnboarding } from "@/lib/onboarding";
import { requireUser, authErrorResponse } from "@/lib/session";

const actionSchema = z.discriminatedUnion("step", [
  communityApplicationSchema.extend({ step: z.literal("application") }),
  communityApplicationSchema.extend({ step: z.literal("application-journey"), littleThing: littleThingSchema }),
  z.object({ step: z.literal("application-draft"), code: joinSchema.shape.code, draft: applicationJourneyDraftSchema }),
  z.object({ step: z.literal("rules"), accepted: z.literal(true), code: joinSchema.shape.code }),
  z.object({ step: z.literal("complete") }),
]);

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const parsed = actionSchema.safeParse(await request.json());
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      return Response.json({
        error: issue?.message ?? "Check that and try again.",
        ...(issue?.path[0] === "socialUrl" ? { code: "invalid-social-url" } : {}),
      }, { status: 400 });
    }

    const input = parsed.data;
    if (input.step === "application-draft") {
      const saved = await saveCommunityApplicationDraft(user, input.code, input.draft);
      return Response.json({ ok: saved }, { status: saved ? 200 : 409 });
    }
    if (input.step === "application" || input.step === "application-journey") {
      const result = await submitCommunityApplication(user, input);
      if (result.status !== "submitted") return Response.json({ code: result.status }, { status: result.status === "telegram-unavailable" ? 503 : 409 });
      if (result.delivery.status === "send") {
        const { email, token } = result.delivery;
        after(() => sendAccountEmailLink(email, token));
      }
      return Response.json({ ok: true });
    }
    const outcome = await (input.step === "rules" ? acceptHouseRules(user, input.code) : finishOnboarding(user));
    if (!outcome.ok) return Response.json({ error: outcome.message }, { status: 409 });
    return Response.json({ ok: true });
  } catch (error) {
    return authErrorResponse(error) ?? Response.json({ error: "Couldn’t save that. Try again." }, { status: 500 });
  }
}
