import { redirect } from "next/navigation";
import { MemberProfile } from "@/components/member-profile/view";
import { currentUser } from "@/lib/session";
import { onboardingReturnPath } from "@/lib/onboarding-return";

export const dynamic = "force-dynamic";
export const metadata = { title: "Profile · SimbaCasa", robots: { index: false } };

export default async function ProfilePage({ searchParams }: {
  searchParams: Promise<{ next?: string; lang?: string; edit?: string }>;
}) {
  const [user, { lang, next, edit }] = await Promise.all([currentUser(), searchParams]);
  if (!user) redirect("/sign-in?next=/profile");
  return <MemberProfile id={user.id} lang={lang} owner={user} editProfile={edit === "1"} next={onboardingReturnPath(next)} />;
}
