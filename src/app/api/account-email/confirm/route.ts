import { after } from "next/server";
import { onMemberApproved } from "@/lib/bot";
import { pendingAccountEmail, verifyAccountEmail } from "@/lib/account-email";
import { currentUser } from "@/lib/session";

export async function POST(request: Request) {
  const form = await request.formData().catch(() => null);
  const token = form?.get("token");
  const success = typeof token === "string" && await verifyAccountEmail(token, userId => {
    after(() => onMemberApproved(userId));
  });

  // Signed in with a confirmed email and nothing else waiting: go on to the next step.
  // Also covers an old link for an address that was already confirmed.
  const viewer = await currentUser().catch(() => null);
  if (viewer && !viewer.isBanned && viewer.accountEmailVerifiedAt && !(await pendingAccountEmail(viewer.id))) {
    const activatedWithEmail = success && viewer.communityActivatedAt
      && viewer.communityActivatedAt.getTime() === viewer.accountEmailVerifiedAt.getTime();
    const next = activatedWithEmail ? "/join/activate"
      : viewer.memberStatus === "pending" && viewer.joinRequestedAt ? "/join?step=status"
      : viewer.onboardingCompletedAt ? "/profile" : "/join";
    return redirect(next);
  }

  const query = new URLSearchParams({ status: success ? "verified" : "expired" });
  return redirect(`/account-email?${query}`);
}

function redirect(location: string) {
  return new Response(null, {
    status: 303, headers: { Location: location, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
  });
}
