import { after } from "next/server";
import { onMemberApproved } from "@/lib/bot";
import { verifyAccountEmail } from "@/lib/account-email";

export async function POST(request: Request) {
  const form = await request.formData().catch(() => null);
  const token = form?.get("token");
  const success = typeof token === "string" && await verifyAccountEmail(token, userId => {
    after(() => onMemberApproved(userId));
  });
  const query = new URLSearchParams({ status: success ? "verified" : "expired" });
  if (form?.get("lang") === "de") query.set("lang", "de");
  return new Response(null, {
    status: 303, headers: { Location: `/account-email?${query}`, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
  });
}
