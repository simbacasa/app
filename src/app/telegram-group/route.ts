import { redirect } from "next/navigation";
import { onboardingEntryPath, onboardingReady } from "@/lib/onboarding-progress";
import { currentUser } from "@/lib/session";
import { groupInviteLink } from "@/lib/telegram-community";

export const dynamic = "force-dynamic";

/** The button in our email about the Telegram group. Only members get as far as the group's link. */
export async function GET() {
  const user = await currentUser();
  if (!user) redirect("/sign-in?next=/telegram-group");
  if (!onboardingReady(user)) redirect(onboardingEntryPath(user));
  redirect(await groupInviteLink(user) ?? "/profile");
}
