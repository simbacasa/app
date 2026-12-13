import Link from "next/link";
import { redirect } from "next/navigation";
import { canSubmitIdentity, hasAcceptedOnboarding } from "@/lib/onboarding-progress";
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
import { BackLink } from "./v6/back-link";
import { OnboardingAction } from "./onboarding-action";
import { LionSeal } from "./v6/lion-seal";

export async function JoinPage({ viewer, code, inviter, next, step, failed }: {
  viewer: User | null;
  code: string | null;
  inviter: { name: string | null; image: string | null } | null;
  next?: string;
  step?: string;
  failed: boolean;
}) {
  const returnTo = safeReturnPath(next);
  const here = code ? `/join/${encodeURIComponent(code)}` : "/join";
  const entry = returnTo === "/" ? here : `${here}?${new URLSearchParams({ next: returnTo })}`;

  if (!viewer) {
    return (
      <TelegramEntry next={entry} errorReturn={entry} failed={failed}>
        {inviter ? <><Invitation inviter={inviter} /><InvitationPrivacyNotice /></> : (
          <p className="mt-4 text-sm text-ink-muted">
            Already in our Telegram group? Continue with Telegram. New to SimbaCasa? Ask a member for an invite link.
          </p>
        )}
      </TelegramEntry>
    );
  }
  const publishing = publishingReturnPath(returnTo);
  if (publishing && !viewer.isBanned && viewer.memberStatus === "member"
    && hasAcceptedOnboarding(viewer) && !needsIdCheckToPublish(viewer)) redirect(publishing);

  if (canSubmitIdentity(viewer) && viewer.idCheckStatus === "submitted") {
    redirect(`/verify?${new URLSearchParams({ next: returnTo })}`);
  }

  if (!viewer.isBanned && viewer.memberStatus === "member"
      && viewer.idCheckStatus === "verified" && viewer.onboardingCompletedAt) redirect(returnTo);

  // New applicants must let the bot reach them before submitting.
  if (!viewer.isBanned && viewer.memberStatus !== "rejected" && await botCanMessage(viewer) === "off") {
    const retry = new URLSearchParams({ ...(returnTo === "/" ? {} : { next: returnTo }), step: "messages" });
    return <BotMessagesStep bot={await botUsername()} retryHref={`${here}?${retry}`} retried={step === "messages"} />;
  }

  const profileHref = `${here}?${new URLSearchParams({ next: returnTo, step: "profile" })}`;
  const rulesHref = `${here}?${new URLSearchParams({ next: returnTo, step: "rules" })}`;
  const revisitProfile = !viewer.onboardingCompletedAt && step === "profile" && Boolean(viewer.onboardingProfileAt);
  const revisitRules = !viewer.onboardingCompletedAt && step === "rules" && Boolean(viewer.onboardingProfileAt && viewer.houseRulesAcceptedAt);

  if (!revisitProfile && !revisitRules && canSubmitIdentity(viewer)
      && viewer.idCheckStatus !== "verified") {
    const verify = new URLSearchParams({ next: returnTo });
    redirect(`/verify?${verify}`);
  }
  if (!viewer.isBanned && viewer.memberStatus === "member"
      && viewer.onboardingCompletedAt && viewer.idCheckStatus !== "verified") {
    redirect(`/verify?${new URLSearchParams({ next: returnTo })}`);
  }

  const blocked = viewer.isBanned || viewer.memberStatus === "rejected";
  if (!blocked && viewer.memberStatus === "pending" && !viewer.onboardingProfileAt
      && !viewer.invitedById && !inviter) {
    const status = await telegramCommunityStatus(viewer);
    if (status !== "member") {
      return (
        <div className="mx-auto max-w-md px-5 pt-8 pb-12 sm:pt-14">
          <h1 className="v6-h1">{status === "outside" ? "You’ll need an invitation." : "We couldn’t check your Telegram membership."}</h1>
          <p className="mt-3 text-body text-ink-muted">
            {status === "outside"
              ? "If you’re already in our Telegram group, try again. Otherwise, ask a SimbaCasa member for an invite link."
              : "Please try again in a moment."}
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <a href={entry} className="btn btn-primary">Try again</a>
            <Link href="/" className="btn btn-secondary">Back to homepage</Link>
          </div>
        </div>
      );
    }
  }
  const showRules = !blocked && Boolean(viewer.onboardingProfileAt) && !revisitProfile
    && (!viewer.houseRulesAcceptedAt || revisitRules);
  return (
    <div className={showRules ? "mx-auto max-w-[38rem] px-3 pt-1 pb-5 sm:px-4 md:max-w-[42rem]" : "mx-auto max-w-md px-5 pt-8 pb-12 sm:pt-14"}>
      {blocked ? (
        <>
          <h1 className="v6-h1">You can’t continue right now.</h1>
          <p className="mt-3 text-body text-ink-muted">If you think this is a mistake, please get in touch with the SimbaCasa team.</p>
        </>
      ) : !viewer.onboardingProfileAt || revisitProfile ? (
        <>
          {(inviter || viewer.invitedById) && <InvitationPrivacyNotice />}
          <JoinForm code={code} defaultName={viewer.name}
                    defaultApplication={viewer.applicationProfile} resumeHref={revisitProfile ? rulesHref : undefined} />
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
          <Link href="/" className="v6-link mt-3 inline-flex min-h-11 items-center">Back to homepage</Link>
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

function InvitationPrivacyNotice() {
  return (
    <aside className="my-4 space-y-2 text-sm text-ink-muted" aria-label="Invitation privacy">
      <p>If you join through a personal invitation link, the member who invited you will be able to see that you have joined SimbaCasa and receive a notification.</p>
      <Link href="/privacy" className="v6-link" target="_blank" rel="noopener">Privacy policy</Link>
      <details lang="de">
        <summary className="cursor-pointer">Hinweis auf Deutsch</summary>
        <p className="mt-1">Wenn du über einen persönlichen Einladungslink beitrittst, kann das einladende Mitglied sehen, dass du SimbaCasa beigetreten bist, und erhält eine Benachrichtigung.</p>
        <Link href="/privacy#deutsch" className="v6-link" target="_blank" rel="noopener">Datenschutzerklärung</Link>
      </details>
    </aside>
  );
}

function Invitation({ inviter }: { inviter: { name: string | null; image: string | null } }) {
  return (
    <div className="mt-4 flex items-center justify-center gap-3 text-sm text-ink-muted">
      <AvatarZoom name={inviter.name} image={inviter.image} size={36} />
      <p>{inviter.name ?? "A member"} invited you to SimbaCasa.</p>
    </div>
  );
}
