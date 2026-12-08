import Link from "next/link";
import { redirect } from "next/navigation";
import type { User } from "@/db/schema";
import { AvatarZoom } from "./avatar-zoom";
import { JoinForm } from "./join-form";
import { TelegramEntry } from "./telegram-entry";
import { OnboardingSteps } from "./onboarding-steps";
import { OnboardingAction } from "./onboarding-action";
import { LionSeal } from "./v6/lion-seal";

export function JoinPage({ viewer, code, inviter, next, failed }: {
  viewer: User | null;
  code: string | null;
  inviter: { name: string | null; image: string | null } | null;
  next?: string;
  failed: boolean;
}) {
  const returnTo = safeReturnPath(next);
  const here = code ? `/join/${encodeURIComponent(code)}` : "/join";
  const entry = returnTo === "/" ? here : `${here}?${new URLSearchParams({ next: returnTo })}`;

  if (!viewer) {
    return (
      <TelegramEntry next={entry} errorReturn={entry} failed={failed}>
        {inviter && <Invitation inviter={inviter} />}
      </TelegramEntry>
    );
  }
  if (!viewer.isBanned && viewer.memberStatus === "member"
      && viewer.idCheckStatus === "verified" && viewer.onboardingCompletedAt) redirect(returnTo);

  if (!viewer.isBanned && viewer.memberStatus === "member"
      && viewer.onboardingProfileAt && viewer.houseRulesAcceptedAt && viewer.idCheckStatus !== "verified") {
    const verify = new URLSearchParams({ next: returnTo });
    redirect(`/verify?${verify}`);
  }
  if (!viewer.isBanned && viewer.memberStatus === "member"
      && viewer.onboardingCompletedAt && viewer.idCheckStatus !== "verified") redirect("/verify");

  const blocked = viewer.isBanned || viewer.memberStatus === "rejected";
  return (
    <div className="mx-auto max-w-md px-5 pt-8 pb-12 sm:pt-14">
      {blocked ? (
        <>
          <h1 className="v6-h1">You can’t continue right now.</h1>
          <p className="mt-3 text-body text-ink-muted">If you think this is a mistake, please get in touch with the SimbaCasa team.</p>
        </>
      ) : !viewer.onboardingProfileAt ? (
        <>
          <OnboardingSteps current="Your profile" />
          <h1 className="v6-h1">Let’s get to know you.</h1>
          <p className="mt-3 text-body text-ink-muted">
            A little about you helps other members get a sense of who they’re sharing their home with.
          </p>
          <div className="mt-6">
            <JoinForm code={code} defaultName={viewer.name} defaultBio={viewer.bio} defaultImage={viewer.image} />
          </div>
        </>
      ) : !viewer.houseRulesAcceptedAt ? (
        <>
          <OnboardingSteps current="House Rules" />
          <h1 className="v6-h1">Our House Rules.</h1>
          <p className="mt-3 text-body text-ink-muted">
            Every home has its own house rules. These are the five we share as a community.
          </p>
          <OnboardingAction step="rules" code={code} />
        </>
      ) : viewer.memberStatus !== "member" ? (
        <>
          <OnboardingSteps current="Identity verification" />
          <h1 className="v6-h1">Let’s build trust.</h1>
          <p className="mt-3 text-body text-ink-muted">
            {viewer.joinRequestedAt
              ? "We’re checking your membership. You can browse homes while you wait."
              : "We’ll check your Telegram group membership before you continue."}
          </p>
          <OnboardingAction step="check-group" code={code} />
          <Link href="/search" className="v6-link mt-3 inline-flex min-h-11 items-center">Browse homes</Link>
        </>
      ) : (
        <>
          <LionSeal size={56} className="mb-5" />
          <h1 className="v6-h1">Welcome to SimbaCasa.</h1>
          <OnboardingAction step="complete" next={returnTo} />
        </>
      )}
    </div>
  );
}

function safeReturnPath(next: string | undefined): string {
  if (typeof next !== "string" || !next.startsWith("/")) return "/";
  try {
    const base = "https://simbacasa.invalid";
    const url = new URL(next, base);
    if (url.origin === base && !url.pathname.startsWith("//")) return url.pathname + url.search + url.hash;
  } catch {
    // Invalid return paths go to the front page.
  }
  return "/";
}

function Invitation({ inviter }: { inviter: { name: string | null; image: string | null } }) {
  return (
    <div className="mt-4 flex items-center justify-center gap-3 text-sm text-ink-muted">
      <AvatarZoom name={inviter.name} image={inviter.image} size={36} />
      <p>{inviter.name ?? "A member"} invited you to SimbaCasa.</p>
    </div>
  );
}
