import { applicationFormOrigin } from "@/lib/application-form-origin";
import { authErrorResponse, requireActivatedMember } from "@/lib/session";
import { refreshTelegramUsername } from "@/lib/telegram-username";

export async function POST(request: Request) {
  if (!applicationFormOrigin(request)) return new Response(null, { status: 403 });
  const headers = { "Cache-Control": "private, no-store" };
  try {
    const { status } = await refreshTelegramUsername(await requireActivatedMember());
    return Response.json({ status }, { headers, status: status === "unavailable" ? 503 : 200 });
  } catch (error) {
    return authErrorResponse(error) ?? Response.json({ status: "unavailable" }, { headers, status: 503 });
  }
}
