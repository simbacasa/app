import { ApplicationJourney } from "./application-journey";
import { ApplicationIdentityIntro } from "./onboarding-intros";
import { ContactUs } from "@/components/contact-us";
import { MemberRemoved } from "./member-removed";
import { memberRemoval } from "@/lib/member-removal";
import { ApplicationFollowupForm } from "./application-followup-form";
import { eligibleForActivation } from "@/lib/community-activation-policy";
import { accountEmailNeeded, onboardingReady } from "@/lib/onboarding-progress";
import { identitySandboxTester } from "@/lib/identity-sandbox-routing";
import { pendingAccountEmail } from "@/lib/account-email";
import { TelegramInterruption } from "./telegram-interruption";
import Link from "next/link";
import { redirect } from "next/navigation";
import { canSubmitIdentity, hasAcceptedOnboarding, needsApplicationInvitation } from "@/lib/onboarding-progress";
import { onboardingReturnPath, publishingReturnPath } from "@/lib/onboarding-return";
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
  const returnTo = onboardingReturnPath(next) ?? (!viewer || onboardingReady(viewer) ? null : onboardingReturnPath(viewer.onboardingReturnPath)) ?? "/";
  const here = code ? `/join/${encodeURIComponent(code)}` : "/join";
  const query = new URLSearchParams({ ...(returnTo !== "/" ? { next: returnTo } : {}), ...language });
  const continueHref = query.size ? `${here}?${query}` : here;
  if (step) query.set("step", step);
  const entry = query.size ? `${here}?${query}` : here;

  const needsInvite = Boolean(viewer && !viewer.isBanned && needsApplicationInvitation(viewer));
  const groupEntry = !code && step === "telegram";
  const membership = viewer?.telegramId && needsInvite && !code ? await telegramCommunityStatus(viewer) : null;
  if (membership === "unavailable") {
    return <section className="onboarding-panel onboarding-centred text-center">
      <h1 className="v6-h1">{de ? "Telegram-Mitgliedschaft prüfen" : "Check Telegram membership"}</h1>
      <p className="mt-3 text-body text-ink-muted">{de ? "Wir konnten deine Mitgliedschaft gerade nicht prüfen. Versuch es bitte erneut." : "We couldn’t check your group membership just now. Please try again."}</p>
      <div className="mt-5 flex flex-col items-center gap-2">
        <a href={entry} className="btn btn-primary">{de ? "Erneut versuchen" : "Try again"}</a>
        <ContactUs topic="technical" context="application" email={viewer?.accountEmail} />
      </div>
    </section>;
  }
  if ((!viewer && !inviter && !groupEntry) || (needsInvite && !referred && membership !== "member")) {
    return <InvitationOnlyMessage de={de} showSignIn={!viewer} />;
  }

  if (!viewer) {
    if (failed) return <TelegramInterruption reason="sign-in" retry={referred && !de ? `${entry}#door` : entry} de={de} />;
    return <TelegramEntry next={entry} errorReturn={entry} failed={failed} de={de} invited={referred} inviterName={inviter?.name?.trim().split(/\s+/)[0] || null} inviteCode={code} groupEntry={groupEntry}>
      {inviter && <><Invitation inviter={inviter} de={de} />{de && <InvitationPrivacyNotice de />}</>}
    </TelegramEntry>;
  }
  if (!viewer.isBanned && viewer.memberStatus === "pending" && viewer.applicationFollowupRequestedAt && !viewer.applicationFollowupAnsweredAt) {
    return <ApplicationFollowupForm question={viewer.applicationFollowupQuestion}
      requestedAt={viewer.applicationFollowupRequestedAt} de={de} retry={followup === "retry"} returnTo="join" />;
  }
  // Keep the invitation from the first visit, so closing the page before the first answer doesn't lose it.
  if (needsInvite && referred && inviter?.id !== viewer.id) await checkCommunityAccess(viewer, code);
  if (eligibleForActivation(viewer)) redirect(`/join/activate?${new URLSearchParams({ next: returnTo, ...language })}`);
  const publishing = publishingReturnPath(returnTo);
  if (publishing && !viewer.isBanned && viewer.memberStatus === "member"
    && (!viewer.communityActivationRequired || viewer.communityActivatedAt) && hasAcceptedOnboarding(viewer) && !accountEmailNeeded(viewer) && !needsIdCheckToPublish(viewer)) redirect(publishing);

  if (step === "status" && viewer.joinRequestedAt && canSubmitIdentity(viewer)
      && (viewer.memberStatus === "pending" || identitySandboxTester(viewer.id))) {
    const verifyHref = `/verify?${new URLSearchParams({ next: returnTo, ...language })}`;
    return <ApplicationTransmission de={de} emailConfirmed={Boolean(viewer.accountEmailVerifiedAt)}
        identityConfirmed={viewer.idCheckStatus === "verified"} identityHref={verifyHref}
        emailHref={accountEmailNeeded(viewer) ? `/account-email?${new URLSearchParams({ next: entry, ...language })}` : undefined} />;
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
    return <ApplicationIdentityIntro href={`/verify?${new URLSearchParams({ next: returnTo })}`} />;
  }
  if (!de && !failed && viewer.memberStatus === "pending" && !viewer.isBanned && !viewer.joinRequestedAt
      && !viewer.onboardingProfileAt && (!needsInvite || referred || membership === "member")) {
    const identityIntro = `${here}?${new URLSearchParams({ next: returnTo, step: "identity-intro" })}`;
    return <>
      <ApplicationJourney viewerId={viewer.id} code={code} continueHref={identityIntro} profile={viewer.applicationProfile} referred={referred}
        email={(await pendingAccountEmail(viewer.id)) ?? viewer.accountEmail ?? undefined} confirmedEmail={confirmedEmail} />
    </>;
  }

  if (needsInvite && (referred || membership === "member") && !failed) {
    return <div className="onboarding-panel">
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

  const removal = viewer.isBanned ? await memberRemoval(viewer.id) : null;
  if (removal) return <MemberRemoved viewer={viewer} removal={removal} />;
  const blocked = viewer.isBanned || viewer.memberStatus === "rejected";
  if (!blocked && viewer.memberStatus === "pending" && viewer.houseRulesAcceptedAt && viewer.joinRequestedAt && !revisitProfile && !revisitRules) {
    return <ApplicationTransmission de={de} emailConfirmed={Boolean(viewer.accountEmailVerifiedAt)}
      identityConfirmed={viewer.idCheckStatus === "verified"}
      emailHref={accountEmailNeeded(viewer) ? `/account-email?${new URLSearchParams({ next: entry, ...language })}` : undefined} />;
  }
  if (!blocked && viewer.memberStatus === "member" && viewer.idCheckStatus === "verified" && accountEmailNeeded(viewer)
      && viewer.houseRulesAcceptedAt && !revisitProfile) redirect(`/account-email?${new URLSearchParams({ next: returnTo, ...language })}`);
  const standalone = blocked || Boolean(viewer.onboardingProfileAt && viewer.houseRulesAcceptedAt && !revisitProfile && !revisitRules);
  return (
    <div className={standalone ? "onboarding-panel onboarding-centred text-center" : "onboarding-panel"}>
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
          {!viewer.joinRequestedAt && <BackLink href={rulesHref} />}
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
          <h1 className="v6-h1">Welcome to&nbsp;SimbaCasa.</h1>
          <OnboardingAction step="complete" next={returnTo} />
        </>
      )}
    </div>
  );
}

function Invitation({ inviter, de }: { inviter: { name: string | null; image: string | null }; de: boolean }) {
  if (!de) return (
    // A long name goes below the photo, so both stay centred.
    <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2">
      <AvatarZoom name={inviter.name} image={inviter.image} size={56} />
      <p>{inviter.name?.trim().split(/\s+/)[0] || "A member"} would love you to join.</p>
    </div>
  );
  return (
    <div className="mt-4 flex items-center justify-center gap-3 text-sm text-ink-muted">
      <AvatarZoom name={inviter.name} image={inviter.image} size={36} />
      <p className="text-left">{inviter.name ?? "Ein Mitglied"} hat dich zu SimbaCasa eingeladen.</p>
    </div>
  );
}
