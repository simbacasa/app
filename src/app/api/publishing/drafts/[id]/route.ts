import { hasAcceptedOnboarding } from "@/lib/onboarding-progress";
import { eligibleForActivation } from "@/lib/community-activation-policy";
import { readSupportBody } from "@/lib/support-request-body";
import { draftId, draftRevision, draftSnapshotError, draftWrite, getAccountDraft, retireAccountDraft, saveAccountDraft } from "@/lib/account-drafts";
import { authErrorResponse, requireApprovedMember } from "@/lib/session";

type Context = { params: Promise<{ id: string }> };
const headers = { "Cache-Control": "private, no-store" };
const reply = (value: object, status = 200) => Response.json(value, { status, headers });

async function handle(context: Context, action: (ownerId: string, id: string) => Promise<Response>) {
  try {
    const member = await requireApprovedMember();
    if (!hasAcceptedOnboarding(member) || eligibleForActivation(member)) return reply({ error: "Finish setting up your account first." }, 403);
    const id = draftId.safeParse((await context.params).id);
    if (!id.success) return reply({ error: "Draft not found." }, 404);
    return await action(member.id, id.data);
  } catch (error) {
    return authErrorResponse(error) ?? reply({ error: "Couldn’t open or save the draft. Try again." }, 500);
  }
}

export function GET(_request: Request, context: Context) {
  return handle(context, async (ownerId, id) => {
    const draft = await getAccountDraft(ownerId, id);
    return draft ? reply(draft) : reply({ error: "Draft not found." }, 404);
  });
}

export function PUT(request: Request, context: Context) {
  return handle(context, async (ownerId, id) => {
    const input = draftWrite.safeParse(await readSupportBody(request, 128_000));
    if (!input.success) return reply({ error: "Check the draft and try again." }, 400);
    const photoError = draftSnapshotError(input.data.kind, input.data.snapshot, ownerId);
    if (photoError) return reply({ error: photoError }, 400);
    const saved = await saveAccountDraft(ownerId, id, input.data);
    return saved ? reply({ id, ...saved }) : reply({ error: "This draft has changed. Open My Posts for the latest version." }, 409);
  });
}

export function DELETE(request: Request, context: Context) {
  return handle(context, async (ownerId, id) => {
    const revision = draftRevision.safeParse(Number(new URL(request.url).searchParams.get("version")));
    if (!revision.success) return reply({ error: "Check the draft and try again." }, 400);
    return await retireAccountDraft(ownerId, id, revision.data)
      ? reply({ id })
      : reply({ error: "This draft has changed or is no longer available." }, 409);
  });
}
