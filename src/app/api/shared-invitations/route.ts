import { z } from "zod";
import { applicationFormOrigin } from "@/lib/application-form-origin";
import { after } from "next/server";
import { announceSharedInvitation, answerSharedInvitation, askWithTelegram, beginSharedInvitation, sharedInvitationInbox } from "@/lib/shared-invitation-requests";
import { passesBotCheck } from "@/lib/bot-check";
import { botCheckFailed } from "@/lib/bot-check-copy";
import { authErrorResponse, requireActivatedMember, requireUser } from "@/lib/session";

const headers = { "Cache-Control": "private, no-store" };
const post = z.object({
  kind: z.enum(["offer", "search"]),
  postId: z.number().int().min(1).max(2_147_483_647),
  note: z.string().trim().min(1).max(600),
});
const input = post.extend({
  firstName: z.string().trim().min(1).max(64),
  email: z.string().trim().max(254).email(),
});
const reply = z.object({ id: z.uuid(), action: z.enum(["send", "decline"]) });
const fail = (error: string, status: number) => Response.json({ error }, { status, headers });

export async function GET() {
  try {
    const member = await requireActivatedMember();
    return Response.json({ requests: await sharedInvitationInbox(member.id) }, { headers });
  } catch (error) {
    return authErrorResponse(error) ?? fail("Couldn’t load your requests.", 500);
  }
}

export async function POST(request: Request) {
  const origin = applicationFormOrigin(request);
  if (!origin) return fail("Reload the page and try again.", 403);
  const body = await request.json().catch(() => null);
  if (body?.with === "telegram") return askSignedIn(request, body);
  const parsed = input.safeParse(body);
  if (!parsed.success) return fail("Check your first name, email and note, then try again.", 400);
  try {
    if (!await passesBotCheck(body.botCheck)) return fail(botCheckFailed, 403);
    const result = await beginSharedInvitation(request, origin, parsed.data);
    if (result === "limited") return fail("Please wait before making another request.", 429);
    if (result === "unavailable") return fail("Invitation requests are unavailable for this post right now.", 409);
    return Response.json({ ok: true }, { status: 202, headers });
  } catch {
    return fail("Couldn’t start your request. Please try again later.", 500);
  }
}

async function askSignedIn(request: Request, body: unknown) {
  const parsed = post.safeParse(body);
  if (!parsed.success) return fail("Write a little note, then try again.", 400);
  try {
    const result = await askWithTelegram(request, await requireUser(), parsed.data);
    if (result.status === "limited") return fail("Please wait before making another request.", 429);
    if (result.status === "not-needed") return fail("You don’t need an invitation any more. Reload the page to carry on.", 409);
    if (result.status === "unavailable") return fail("Invitation requests are unavailable for this post right now.", 409);
    const { id } = result;
    if (id) after(() => announceSharedInvitation(id));
    return Response.json({ ok: true }, { status: 201, headers });
  } catch (error) {
    return authErrorResponse(error) ?? fail("Couldn’t send your request. Please try again later.", 500);
  }
}

export async function PATCH(request: Request) {
  if (!applicationFormOrigin(request)) return fail("Reload the page and try again.", 403);
  const parsed = reply.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail("Check the request and try again.", 400);
  try {
    const member = await requireActivatedMember();
    const { id, action } = parsed.data;
    const ok = await answerSharedInvitation(member.id, id, action);
    return ok ? Response.json({ ok: true }, { headers }) : fail("This request could not be completed. Check your invitation access and the post’s status.", 409);
  } catch (error) {
    return authErrorResponse(error) ?? fail("Couldn’t update your request.", 500);
  }
}
