import { accountEmailDeliveryAvailable } from "@/lib/billing-email";
import { accountEmailInput, accountEmailRefused, requestAccountEmail, sendAccountEmailLink } from "@/lib/account-email";
import { passesBotCheck } from "@/lib/bot-check";
import { authErrorResponse, requireUser } from "@/lib/session";

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const body = await request.json().catch(() => null);
    const parsed = accountEmailInput.safeParse(body?.email);
    if (!parsed.success) return Response.json({ code: "invalid" }, { status: 400 });
    if (!await passesBotCheck(body.botCheck)) return Response.json({ code: "bot-check" }, { status: 403 });
    const result = await requestAccountEmail(user.id, parsed.data);
    if (result.status === "unavailable") return Response.json({ code: "unavailable" }, { status: 409 });
    if (result.status === "wait") return Response.json({ code: "wait" }, { status: 429 });
    const deliveryReady = accountEmailDeliveryAvailable(parsed.data);
    if (result.status === "send") await sendAccountEmailLink(result.email, result.token);
    const refused = deliveryReady && result.status !== "verified" ? await accountEmailRefused(user.id) : null;
    if (refused) return Response.json({ code: refused === "waiting" ? "waiting" : "not-sent" }, { status: 503 });
    return Response.json({ code: result.status, deliveryReady });
  } catch (error) {
    return authErrorResponse(error) ?? Response.json({ code: "unavailable" }, { status: 503 });
  }
}
