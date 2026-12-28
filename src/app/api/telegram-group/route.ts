import { authErrorResponse, requireActivatedMember } from "@/lib/session";
import { telegramCommunityStatus } from "@/lib/telegram-community";

/** Whether the bot has let this member into our Telegram group yet. Asked by the box with the way in. */
export async function GET() {
  const headers = { "Cache-Control": "private, no-store" };
  try {
    const status = await telegramCommunityStatus(await requireActivatedMember());
    return Response.json({ joined: status === "member" }, { headers });
  } catch (error) {
    return authErrorResponse(error) ?? Response.json({ joined: false }, { headers, status: 503 });
  }
}
