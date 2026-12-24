import { ApplicationJourney } from "./application-journey";
import { ApplicationScene } from "./v6/application-scene";
import { HomeBanner } from "./v3/home-banner";
import { ContactUs } from "@/components/contact-us";
import { ApplicationFollowupForm } from "./application-followup-form";
import { eligibleForActivation } from "@/lib/community-activation-policy";
import { accountEmailNeeded, onboardingReady } from "@/lib/onboarding-progress";
import { identitySandboxTester } from "@/lib/identity-sandbox-routing";
import { pendingAccountEmail } from "@/lib/account-email";
import { TelegramInterruption } from "./telegram-interruption";
import Link from "next/link";
import { redirect } from "next/navigation";
import { canSubmitIdentity, hasAcceptedOnboarding, needsApplicationInvitation } from "@/lib/onboarding-progress";
import { publishingReturnPath } from "@/lib/onboarding-return";
import { needsIdCheckToPublish } from "@/lib/session";
import { telegramCommunityStatus } from "@/lib/telegram-community";
import { botCanMessage, botUsername } from "@/lib/bot-messages";
import { BotMessagesStep } from "./bot-messages-step";
import type { User } from "@/db/schema";
import { AvatarZoom } from "./avatar-zoom";
import { JoinForm } from "./join-form";
import { TelegramEntry } from "./telegram-entry";
import { OnboardingStage } from "./onboarding-steps";
import { BackLink, BackToSimbaCasa } from "./v6/back-link";
import { OnboardingAction } from "./onboarding-action";
import { ApplicationTransmission } from "./v6/application-transmission";
import { InvitationPrivacyNotice } from "./invitation-privacy-notice";
import { InvitationOnlyMessage } from "./invitation-only-message";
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
  const query = new URLSearchParams({ ...(returnTo !== "/" ? { next: returnTo } : {}), ...language });
  const continueHref = query.size ? `${here}?${query}` : here;
  if (step) query.set("step", step);
  const entry = query.size ? `${here}?${query}` : here;

  const needsInvite = Boolean(viewer && !viewer.isBanned && needsApplicationInvitation(viewer));
  const groupEntry = !code && step === "telegram";
  const membership = viewer?.telegramId && needsInvite && !code ? await telegramCommunityStatus(viewer) : null;
  if (membership === "unavailable") {
    return <section className="mx-auto max-w-md px-5 py-12">
      <h1 className="v6-h1">{de ? "Telegram-Mitgliedschaft prüfen" : "Check Telegram membership"}</h1>
      <p className="mt-3 text-body text-ink-muted">{de ? "Wir konnten deine Mitgliedschaft gerade nicht prüfen. Versuch es bitte erneut." : "We couldn’t check your group membership just now. Please try again."}</p>
      <a href={entry} className="btn btn-primary mt-5">{de ? "Erneut versuchen" : "Try again"}</a>
      <ContactUs topic="technical" context="application" email={viewer?.accountEmail} />
    </section>;
  }
  if ((!viewer && !inviter && !groupEntry) || (needsInvite && !referred && membership !== "member")) {
    return <InvitationOnlyMessage de={de} showSignIn={!viewer} />;
  }

  if (!viewer) {
    if (failed) return <TelegramInterruption reason="sign-in" retry={entry} de={de} />;
    return <TelegramEntry next={entry} errorReturn={entry} failed={failed} de={de} invited={referred} groupEntry={groupEntry}>
      {inviter && <><Invitation inviter={inviter} de={de} /><InvitationPrivacyNotice de={de} language={de ? undefined : "en"} showPrivacyLink={de} /></>}
    </TelegramEntry>;
  }
  if (!viewer.isBanned && viewer.memberStatus === "pending" && viewer.applicationFollowupRequestedAt && !viewer.applicationFollowupAnsweredAt) {
    return <ApplicationFollowupForm question={viewer.applicationFollowupQuestion}
      requestedAt={viewer.applicationFollowupRequestedAt} de={de} retry={followup === "retry"} returnTo="join" />;
  }
  if (eligibleForActivation(viewer)) redirect(`/join/activate?${new URLSearchParams({ next: returnTo, ...language })}`);
  const publishing = publishingReturnPath(returnTo);
  if (publishing && !viewer.isBanned && viewer.memberStatus === "member"
    && (!viewer.communityActivationRequired || viewer.communityActivatedAt) && hasAcceptedOnboarding(viewer) && !accountEmailNeeded(viewer) && !needsIdCheckToPublish(viewer)) redirect(publishing);

  if (step === "status" && viewer.joinRequestedAt && canSubmitIdentity(viewer)
      && (viewer.memberStatus === "pending" || identitySandboxTester(viewer.id))) {
    const verifyHref = `/verify?${new URLSearchParams({ next: returnTo, ...language })}`;
    return <div className="mx-auto max-w-xl px-5 py-8 sm:py-12">
      <BackToSimbaCasa de={de} />
      <ApplicationTransmission de={de} emailConfirmed={Boolean(viewer.accountEmailVerifiedAt)}
        identityConfirmed={viewer.idCheckStatus === "verified"} identityHref={verifyHref}
        emailHref={accountEmailNeeded(viewer) ? `/account-email?${new URLSearchParams({ next: entry, ...language })}` : undefined} />
    </div>;
  }

  if (canSubmitIdentity(viewer) && viewer.idCheckStatus === "submitted") {
    redirect(`/verify?${new URLSearchParams({ next: returnTo, ...language })}`);
  }

  if (onboardingReady(viewer)) redirect(returnTo);

  // New applicants must let the bot reach them before submitting.
  if (!viewer.isBanned && viewer.memberStatus === "pending" && !viewer.joinRequestedAt && await botCanMessage(viewer) === "off") {
    const retry = new URLSearchParams({ ...(returnTo === "/" ? {} : { next: returnTo }), step: "messages", ...language });
    return <BotMessagesStep bot={await botUsername()} retryHref={`${here}?${retry}`} retried={step === "messages"} de={de} />;
  }

  // The application shows a confirmed address as text and keeps it.
  const confirmedEmail = viewer.accountEmailVerifiedAt ? viewer.accountEmail ?? undefined : undefined;

  if (!de && step === "identity-intro" && viewer.applicationProfile?.littleThing && !viewer.joinRequestedAt
      && viewer.idCheckStatus === "none" && canSubmitIdentity(viewer)) {
    return <>
      <HomeBanner quiet />
      <section className="mx-auto max-w-lg space-y-4 px-5 py-8 text-center">
        <ApplicationScene scene="identity" />
        <h1 className="v6-h1">Built on trust.</h1>
        <p>Knowing who we share our homes with matters. That’s why every member completes an identity check.</p>
        <Link className="btn btn-primary" href={`/verify?${new URLSearchParams({ next: returnTo })}`}>Verify my identity</Link>
        <div><Link href="/legal#privacy" className="v6-link inline-flex min-h-11 items-center text-sm">Privacy Notice</Link></div>
      </section>
    </>;
  }
  if (!de && !failed && viewer.memberStatus === "pending" && !viewer.isBanned && !viewer.joinRequestedAt
      && !viewer.onboardingProfileAt && (!needsInvite || referred || membership === "member")) {
    const identityIntro = `${here}?${new URLSearchParams({ next: returnTo, step: "identity-intro" })}`;
    return <>
      <HomeBanner quiet />
      <ApplicationJourney code={code} continueHref={identityIntro} profile={viewer.applicationProfile} referred={referred}
        email={(await pendingAccountEmail(viewer.id)) ?? viewer.accountEmail ?? undefined} confirmedEmail={confirmedEmail} />
    </>;
  }

  if (needsInvite && (referred || membership === "member") && !failed) {
    return <div className="mx-auto max-w-md px-5 pt-8 pb-12 sm:pt-14">
      <BackToSimbaCasa de={de} />
      <JoinForm viewerId={viewer.id} de={de} referred code={code} continueHref={continueHref} defaultApplication={viewer.applicationProfile} defaultAccepted={Boolean(viewer.houseRulesAcceptedAt)} firstName={viewer.name?.trim().split(/\s+/)[0]}
        defaultEmail={(await pendingAccountEmail(viewer.id)) ?? viewer.accountEmail ?? undefined} confirmedEmail={confirmedEmail} />
    </div>;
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
  if (!blocked && viewer.memberStatus === "pending" && viewer.houseRulesAcceptedAt && viewer.joinRequestedAt && !revisitProfile && !revisitRules) {
    return <div className="mx-auto max-w-xl px-5 py-8 sm:py-12">
      <BackToSimbaCasa de={de} />
      <div className="mb-2"><BackLink href={rulesHref}>{de ? "Zurück zu den Hausregeln" : "Back to House Rules"}</BackLink></div>
      <ApplicationTransmission de={de} emailConfirmed={Boolean(viewer.accountEmailVerifiedAt)} identityConfirmed={viewer.idCheckStatus === "verified"} emailHref={accountEmailNeeded(viewer) ? `/account-email?${new URLSearchParams({next: entry, ...language})}` : undefined} />
    </div>;
  }
  if (!blocked && viewer.memberStatus === "member" && viewer.idCheckStatus === "verified" && accountEmailNeeded(viewer)
      && viewer.houseRulesAcceptedAt && !revisitProfile) redirect(`/account-email?${new URLSearchParams({ next: returnTo, ...language })}`);
  const showRules = !blocked && Boolean(viewer.onboardingProfileAt) && !revisitProfile
    && (!viewer.houseRulesAcceptedAt || revisitRules);
  return (
    <div className={showRules ? "mx-auto max-w-[38rem] px-3 pt-1 pb-5 sm:px-4 md:max-w-[42rem]" : "mx-auto max-w-md px-5 pt-8 pb-12 sm:pt-14"}>
      <BackToSimbaCasa de={de} />
      {blocked ? (
        <>
          <h1 className="v6-h1">{viewer.isBanned
            ? (de ? "Du kannst gerade nicht fortfahren." : "You can’t continue right now.")
            : (de ? "Deine Bewerbung wurde nicht angenommen." : "Your application wasn’t approved.")}</h1>
          <p className="mt-3 text-body text-ink-muted">{de ? "Wenn du glaubst, dass ein Fehler vorliegt, melde dich gern bei uns." : "If you think this is a mistake, please get in touch with the SimbaCasa team."}</p>
          <ContactUs topic="account" context="application" email={viewer.accountEmail}
            label={de ? "Kontaktiere uns" : "Contact us"} className="btn btn-primary mt-4" />
        </>
      ) : !viewer.onboardingProfileAt || revisitProfile || (accountEmailNeeded(viewer) && !viewer.houseRulesAcceptedAt) ? (
        <>
          <JoinForm viewerId={viewer.id} de={de} referred={referred} code={code} continueHref={continueHref} firstName={viewer.name?.trim().split(/\s+/)[0]} defaultApplication={viewer.applicationProfile} defaultAccepted={Boolean(viewer.houseRulesAcceptedAt)}
            defaultEmail={(await pendingAccountEmail(viewer.id)) ?? viewer.accountEmail ?? undefined} confirmedEmail={confirmedEmail} />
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
          <h1 className="v6-h1">{viewer.joinRequestedAt ? "Application under review." : "Complete your identity check."}</h1>
          <p className="mt-3 text-body text-ink-muted">
            {viewer.joinRequestedAt
              ? "We’ll let you know on Telegram when you can continue."
              : "Submit your identity information to send your application to our team."}
          </p>
          {!viewer.joinRequestedAt && <Link href={de ? "/verify?lang=de" : "/verify"} className="btn btn-primary mt-3">{de ? "Identität bestätigen" : "Confirm identity"}</Link>}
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
