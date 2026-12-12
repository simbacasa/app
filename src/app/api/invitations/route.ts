import { invitationHistory, inviteUrl, personalInviteCode } from "@/lib/invites";
import { authErrorResponse, requireApprovedMember } from "@/lib/session";

const headers = { "Cache-Control": "private, no-store" };
const error = (message: string, status: number) => Response.json({ error: message }, { status, headers });

async function invitationResponse(replace = false) {
  const user = await requireApprovedMember();
  const code = await personalInviteCode(user.id, replace);
  const history = await invitationHistory(user.id);
  return Response.json({
    url: code ? inviteUrl(code) : null,
    history: history.map(({ date, status, completed }) => ({
      date, status: status === "member" ? "Joined" : status === "rejected" ? "Application closed"
        : completed ? "Awaiting approval" : "Registration started",
    })),
  }, { headers });
}

export async function GET() {
  try {
    return await invitationResponse();
  } catch (e) {
    return authErrorResponse(e) ?? error("Couldn’t load your invitation link. Please try again.", 500);
  }
}

export async function POST(request: Request) {
  try {
    if (request.headers.get("origin") !== new URL(request.url).origin) return error("Open SimbaCasa to manage invitations.", 403);
    return await invitationResponse(true);
  } catch (e) {
    return authErrorResponse(e) ?? error("Couldn’t replace your invitation link. Please try again.", 500);
  }
}
