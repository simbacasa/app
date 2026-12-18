import Link from "next/link";
import { redirect } from "next/navigation";
import type { User } from "@/db/schema";
import { AvatarZoom } from "./avatar-zoom";
import { JoinForm } from "./join-form";
import { TelegramEntry } from "./telegram-entry";
import { OnboardingStage } from "./onboarding-steps";
import { BackLink } from "./v6/back-link";
import { OnboardingAction } from "./onboarding-action";
import { LionSeal } from "./v6/lion-seal";

export function JoinPage({ viewer, code, inviter, next, step, lang, failed }: {
  viewer: User | null;
  code: string | null;
  inviter: { name: string | null; image: string | null } | null;
  next?: string;
  step?: string;
  lang?: string;
  failed: boolean;
}) {
  const returnTo = safeReturnPath(next);
  const here = code ? `/join/${encodeURIComponent(code)}` : "/join";
  const language: Record<string, string> = lang === "de" ? { lang } : {};
  const entryParams = new URLSearchParams({ ...language, ...(returnTo !== "/" ? { next: returnTo } : {}) });
  const entry = entryParams.size ? `${here}?${entryParams}` : here;

  if (!viewer) {
    return (
      <TelegramEntry next={entry} errorReturn={entry} failed={failed}>
        {inviter && <Invitation inviter={inviter} />}
      </TelegramEntry>
    );
  }
  if (!viewer.isBanned && viewer.memberStatus === "member"
      && viewer.idCheckStatus === "verified" && viewer.onboardingCompletedAt) redirect(returnTo);

  const profileHref = `${here}?${new URLSearchParams({ ...language, next: returnTo, step: "profile" })}`;
  const rulesHref = `${here}?${new URLSearchParams({ ...language, next: returnTo, step: "rules" })}`;
  const revisitProfile = !viewer.onboardingCompletedAt && step === "profile" && Boolean(viewer.onboardingProfileAt);
  const revisitRules = !viewer.onboardingCompletedAt && step === "rules" && Boolean(viewer.onboardingProfileAt && viewer.houseRulesAcceptedAt);

  if (!revisitProfile && !revisitRules && !viewer.isBanned && viewer.memberStatus === "member"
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
      ) : !viewer.onboardingProfileAt || revisitProfile ? (
        <>
          <JoinForm code={code} defaultName={viewer.name} defaultImage={viewer.image}
                    defaultApplication={viewer.applicationProfile} defaultProfileAnswers={viewer.profileAnswers}
                    german={lang === "de"} resumeHref={revisitProfile ? entry : undefined} />
        </>
      ) : !viewer.houseRulesAcceptedAt || revisitRules ? (
        <>
          <BackLink href={profileHref}>Back to your profile</BackLink>
          <OnboardingStage>House Rules</OnboardingStage>
          <h1 className="v6-h1">Our House Rules.</h1>
          <p className="mt-3 text-body text-ink-muted">
            Every home has its own house rules. These are the five we share as a community.
          </p>
          <OnboardingAction step="rules" code={code} resumeHref={revisitRules ? entry : undefined} />
        </>
      ) : viewer.memberStatus !== "member" ? (
        <>
          <BackLink href={rulesHref}>Back to House Rules</BackLink>
          <OnboardingStage>Identity verification</OnboardingStage>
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
