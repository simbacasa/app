import { cookies } from "next/headers";
import { NUDGE_DISMISSED_COOKIE } from "@/lib/profile-prompts";
import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { onboardingReady } from "@/lib/onboarding-progress";
import { onboardingReturnPath } from "@/lib/onboarding-return";
import { ProfileForm } from "@/components/profile-form";

export const dynamic = "force-dynamic";
export const metadata = { title: "Profile · SimbaCasa" };

export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const user = await currentUser();
  if (!user) redirect("/sign-in?next=/profile");
  const { next } = await searchParams;
  const ready = onboardingReady(user);
  const nudgeDismissed = (await cookies()).get(NUDGE_DISMISSED_COOKIE)?.value === "1";
  const returnTo = onboardingReturnPath(user.onboardingReturnPath);

  return (
    <div className="mx-auto max-w-lg px-4 py-8">
      <h1 className="v3-title text-[clamp(2rem,1.6rem+1.6vw,2.5rem)]">Your profile</h1>
      <p className="mt-1.5 text-sm text-ink-soft">
        {user.telegramHandle ?? "Signed in with Telegram"}
        {" · "}
        <Link href={`/members/${user.id}`} className="underline underline-offset-2 hover:text-ink">
          Preview your member profile
        </Link>
        {user.memberStatus === "member" && (
          <>
            {" · "}
            <Link href="/invite" className="underline underline-offset-2 hover:text-ink">
              Invite a friend
            </Link>
          </>
        )}
      </p>

      {ready && !user.isBanned && <Link href="/post" className="btn btn-secondary mt-5">Create a post</Link>}

      {!user.isBanned && user.memberStatus !== "rejected" && (!ready || returnTo) && (
        <div className="mt-5">
          <Link href={ready ? returnTo! : "/join"} className="btn btn-secondary">
            {ready ? "Pick up where you left off" : "Application status"}
          </Link>
        </div>
      )}

      {!user.telegramHandle && (
        <div className="card bg-accent-soft border-none px-4 py-3 mt-6 text-sm text-accent-ink">
          <p className="font-medium">
            {next ? "Set a Telegram username before you post." : "You don't have a Telegram username yet."}
          </p>
          <p className="mt-1">
            Members reach each other through Telegram usernames. Add one in
            Telegram (Settings → Username), then sign out and sign in again here.
          </p>
        </div>
      )}

      <section className="mt-6 border-y border-line py-4">
        <h2 className="v6-h2">Membership</h2>
        <Link href="/profile/membership" className="v6-link mt-2 inline-block">Manage membership</Link>
      </section>

      <div className="mt-6">
        <ProfileForm
          showCompletionReminder={ready && !user.isBanned && !nudgeDismissed}
          name={user.name}
          bio={user.bio}
          socialUrl={user.socialUrl}
          profileAnswers={user.profileAnswers}
          image={user.image}
          telegramHandle={user.telegramHandle}
          next={next ?? null}
        />
      </div>
    </div>
  );
}
