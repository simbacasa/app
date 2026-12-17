import { ApplicationFollowupForm } from "./application-followup-form";
import { eligibleForActivation } from "@/lib/community-activation-policy";
import { accountEmailNeeded } from "@/lib/onboarding-progress";
import { pendingAccountEmail } from "@/lib/account-email";
import { TelegramInterruption } from "./telegram-interruption";
import Link from "next/link";
import { redirect } from "next/navigation";
import { canSubmitIdentity, hasAcceptedOnboarding } from "@/lib/onboarding-progress";
import { publishingReturnPath } from "@/lib/onboarding-return";
import { needsIdCheckToPublish } from "@/lib/session";
import { checkCommunityAccess } from "@/lib/onboarding";
import { telegramCommunityStatus } from "@/lib/telegram-community";
import { botCanMessage, botUsername } from "@/lib/bot-messages";
import { BotMessagesStep } from "./bot-messages-step";
import type { User } from "@/db/schema";
import { AvatarZoom } from "./avatar-zoom";
import { JoinForm } from "./join-form";
import { TelegramEntry } from "./telegram-entry";
import { OnboardingStage } from "./onboarding-steps";
import { BackLink } from "./v6/back-link";
import { OnboardingAction } from "./onboarding-action";
import { ApplicationTransmission } from "./v6/application-transmission";
import { InvitationPrivacyNotice } from "./invitation-privacy-notice";
import { LionSeal } from "./v6/lion-seal";

export async function JoinPage({ viewer, code, inviter, next, step, failed, followup, de = false }: {
  viewer: User | null;
  code: string | null;
  inviter: { id: string; name: string | null; image: string | null } | null;
  next?: string;
  step?: string;
  failed: boolean;
  followup?: string;
  de?: boolean;
}) {
  const referred = Boolean(code && inviter && (!viewer || (viewer.memberStatus === "pending" && (!viewer.invitedById || viewer.invitedById === inviter.id))));
  const language: Record<string, string> = de ? { lang: "de" } : {};
  const returnTo = safeReturnPath(next);
  const here = code ? `/join/${encodeURIComponent(code)}` : "/join";
  const query = new URLSearchParams({
    ...(returnTo !== "/" ? { next: returnTo } : {}),
    ...(step ? { step } : {}), ...(de ? { lang: "de" } : {}),
  });
  const entry = query.size ? `${here}?${query}` : here;

  if (!viewer) {
    if (failed) return <TelegramInterruption reason="sign-in" retry={entry} de={de} />;
    return (
      <TelegramEntry next={entry} errorReturn={entry} failed={failed}>
        {inviter ? <><Invitation inviter={inviter} de={de} /><InvitationPrivacyNotice de={de} /></> : (
          <p className="mt-4 text-sm text-ink-muted">
            {de ? "Schon in unserer Telegram-Gruppe? Fahre mit Telegram fort. Wenn du neu bei SimbaCasa bist, bitte ein Mitglied um einen Einladungslink."
              : "Already in our Telegram group? Continue with Telegram. New to SimbaCasa? Ask a member for an invite link."}{" "}
            <Link href={de ? "/privacy#deutsch" : "/privacy"} className="v6-link">{de ? "Datenschutzerklärung" : "Privacy policy"}</Link>
          </p>
        )}
      </TelegramEntry>
    );
  }
  if (!viewer.isBanned && viewer.memberStatus === "pending" && viewer.applicationFollowupRequestedAt && !viewer.applicationFollowupAnsweredAt) {
    return <ApplicationFollowupForm question={viewer.applicationFollowupQuestion}
      requestedAt={viewer.applicationFollowupRequestedAt} de={de} retry={followup === "retry"} returnTo="join" />;
  }
  if (eligibleForActivation(viewer)) redirect(de ? "/join/activate?lang=de" : "/join/activate");
  if (viewer.communityActivationRequired && !viewer.communityEntrySource && !viewer.isBanned && viewer.memberStatus !== "rejected") {
    // Opening a working invite link is the confirmation: record it and move on.
    if (code && inviter && inviter.id !== viewer.id && (await checkCommunityAccess(viewer, code)).ok) redirect(entry);
    return <div className="mx-auto max-w-md px-5 py-10">
      <h1 className="v6-h1">{de ? "Willkommen bei SimbaCasa." : "Welcome to SimbaCasa."}</h1>
      <p className="mt-2 text-sm text-ink-muted">{de ? "Bestätige deinen Zugang, um Angebote und Gesuche anzusehen." : "Confirm your invitation to browse homes and searches."}</p>
      <OnboardingAction step="check-group" code={code} de={de} />
    </div>;
  }
  const publishing = publishingReturnPath(returnTo);
  if (publishing && !viewer.isBanned && viewer.memberStatus === "member"
    && (!viewer.communityActivationRequired || viewer.communityActivatedAt) && hasAcceptedOnboarding(viewer) && !accountEmailNeeded(viewer) && !needsIdCheckToPublish(viewer)) redirect(publishing);

  if (canSubmitIdentity(viewer) && viewer.idCheckStatus === "submitted") {
    redirect(`/verify?${new URLSearchParams({ next: returnTo, ...language })}`);
  }

  if (!viewer.isBanned && viewer.memberStatus === "member"
      && viewer.idCheckStatus === "verified" && viewer.onboardingCompletedAt) redirect(returnTo);

  // New applicants must let the bot reach them before submitting.
  if (!viewer.isBanned && viewer.memberStatus !== "rejected" && await botCanMessage(viewer) === "off") {
    const retry = new URLSearchParams({ ...(returnTo === "/" ? {} : { next: returnTo }), step: "messages", ...language });
    return <BotMessagesStep bot={await botUsername()} retryHref={`${here}?${retry}`} retried={step === "messages"} />;
  }

  const profileHref = `${here}?${new URLSearchParams({ next: returnTo, step: "profile", ...language })}`;
  const rulesHref = `${here}?${new URLSearchParams({ next: returnTo, step: "rules", ...language })}`;
  const revisitProfile = !viewer.onboardingCompletedAt && step === "profile" && Boolean(viewer.onboardingProfileAt);
  const revisitRules = !viewer.onboardingCompletedAt && step === "rules" && Boolean(viewer.onboardingProfileAt && viewer.houseRulesAcceptedAt);

  if (!revisitProfile && !revisitRules && canSubmitIdentity(viewer)
      && viewer.idCheckStatus !== "verified") {
    const verify = new URLSearchParams({ next: returnTo, ...language });
    redirect(`/verify?${verify}`);
  }
  if (!viewer.isBanned && viewer.memberStatus === "member"
      && viewer.onboardingCompletedAt && viewer.idCheckStatus !== "verified") {
    redirect(`/verify?${new URLSearchParams({ next: returnTo, ...language })}`);
  }

  const blocked = viewer.isBanned || viewer.memberStatus === "rejected";
  if (!blocked && viewer.memberStatus === "pending" && !viewer.onboardingProfileAt
      && !viewer.invitedById && !inviter) {
    const status = await telegramCommunityStatus(viewer);
    if (status === "unavailable") return <TelegramInterruption retry={entry} reason="membership" de={de} />;
    if (status === "outside") {
      return (
        <div className="mx-auto max-w-md px-5 pt-8 pb-12 sm:pt-14">
          <h1 className="v6-h1">{de ? "Du brauchst eine Einladung." : "You’ll need an invitation."}</h1>
          <p className="mt-3 text-body text-ink-muted">
            {de ? "Wenn du schon in unserer Telegram-Gruppe bist, versuch es erneut. Ansonsten bitte ein Mitglied um einen Einladungslink."
              : "If you’re already in our Telegram group, try again. Otherwise, ask a SimbaCasa member for an invite link."}
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <a href={entry} className="btn btn-primary">{de ? "Erneut versuchen" : "Try again"}</a>
            <Link href="/" className="btn btn-secondary">{de ? "Zur Startseite" : "Take me home"}</Link>
          </div>
        </div>
      );
    }
  }
  if (!blocked && viewer.memberStatus === "pending" && viewer.houseRulesAcceptedAt && viewer.joinRequestedAt && !revisitProfile && !revisitRules) {
    return <div className="mx-auto max-w-xl px-5 py-8 sm:py-12">
      <div className="mb-2"><BackLink href={rulesHref}>{de ? "Zurück zu den Hausregeln" : "Back to House Rules"}</BackLink></div>
      <ApplicationTransmission de={de} />
    </div>;
  }
  if (!blocked && viewer.memberStatus === "member" && viewer.idCheckStatus === "verified" && accountEmailNeeded(viewer)
      && viewer.houseRulesAcceptedAt && !revisitProfile) redirect(de ? "/account-email?lang=de" : "/account-email");
  const showRules = !blocked && Boolean(viewer.onboardingProfileAt) && !revisitProfile
    && (!viewer.houseRulesAcceptedAt || revisitRules);
  return (
    <div className={showRules ? "mx-auto max-w-[38rem] px-3 pt-1 pb-5 sm:px-4 md:max-w-[42rem]" : "mx-auto max-w-md px-5 pt-8 pb-12 sm:pt-14"}>
      {blocked ? (
        <>
          <h1 className="v6-h1">You can’t continue right now.</h1>
          <p className="mt-3 text-body text-ink-muted">If you think this is a mistake, please get in touch with the SimbaCasa team.</p>
        </>
      ) : !viewer.onboardingProfileAt || revisitProfile || (accountEmailNeeded(viewer) && !viewer.houseRulesAcceptedAt) ? (
        <>
          {viewer.communityEntrySource && <Link href={de ? "/explore?lang=de" : "/explore"} className="v6-link mb-3 inline-flex min-h-11 items-center">
            {de ? "Angebote und Gesuche ansehen" : "Browse homes and searches"}
          </Link>}
          <JoinForm de={de} referred={referred} code={code} defaultApplication={viewer.applicationProfile}
            defaultEmail={(await pendingAccountEmail(viewer.id)) ?? viewer.accountEmail ?? undefined} />
        </>
      ) : !viewer.houseRulesAcceptedAt || revisitRules ? (
        <>
          <BackLink href={profileHref} />
          <h1 className="v6-h1">Our House Rules.</h1>
          <p className="mt-1 hidden text-sm text-ink-muted sm:block">
            Every home has its own house rules. These are the five we share as a community.
          </p>
          <OnboardingAction step="rules" code={code} resumeHref={revisitRules ? entry : undefined} />
        </>
      ) : viewer.memberStatus !== "member" ? (
        <>
          <BackLink href={rulesHref} />
          <OnboardingStage>Application</OnboardingStage>
          <h1 className="v6-h1">{viewer.joinRequestedAt ? "Application under review." : "Checking your Telegram membership."}</h1>
          <p className="mt-3 text-body text-ink-muted">
            {viewer.joinRequestedAt
              ? "We’ll let you know on Telegram when you can continue."
              : "We’ll check your Telegram group membership before you continue."}
          </p>
          {!viewer.joinRequestedAt && <OnboardingAction step="check-group" code={code} />}
          <Link href="/" className="v6-link mt-3 inline-flex min-h-11 items-center">Take me home</Link>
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

function Invitation({ inviter, de }: { inviter: { name: string | null; image: string | null }; de: boolean }) {
  return (
    <div className="mt-4 flex items-center justify-center gap-3 text-sm text-ink-muted">
      <AvatarZoom name={inviter.name} image={inviter.image} size={36} />
      <p>{de ? `${inviter.name ?? "Ein Mitglied"} hat dich zu SimbaCasa eingeladen.` : `${inviter.name ?? "A member"} invited you to SimbaCasa.`}</p>
    </div>
  );
}
