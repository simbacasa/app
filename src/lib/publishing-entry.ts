import { draftId, getAccountDraft } from "./account-drafts";
import { searchAlertOptions } from "./search-alert-settings";
import { eligibleForActivation } from "./community-activation-policy";
import { knownNotificationConnection } from "@/lib/bot-messages";
import { getDb } from "@/db";
import { hasContact } from "@/lib/contact";
import { isAiConfigured } from "@/lib/listing-draft";
import { MAX_ACTIVE_LISTINGS, TOO_MANY_LISTINGS } from "@/lib/listing-rules";
import { hasAcceptedOnboarding } from "@/lib/onboarding-progress";
import { postFormHref, searchPostHref } from "@/lib/post-prefill";
import { countActiveOffers, countActiveSearches } from "@/lib/post-limits";
import { freePostingText } from "@/lib/launch-copy";
import { hasActiveMembership, publishingNow } from "@/lib/publishing-rights";
import { MAX_ACTIVE_SEARCHES, TOO_MANY_SEARCHES } from "@/lib/request-rules";
import { currentUser, isMember, needsIdCheckToPublish } from "@/lib/session";
import { ownPublishedPlaces } from "@/lib/swap";
import type { PublishingEntry, PublishingKind } from "@/lib/publishing-types";

export async function publishingEntry(kind: PublishingKind, raw: URLSearchParams | Record<string, string | string[] | undefined>, publishing = false): Promise<PublishingEntry> {
  const offer = kind === "offer";
  const base = offer ? postFormHref(raw) : searchPostHref(raw);
  const candidate = raw instanceof URLSearchParams ? raw.get("draft") : raw.draft;
  const parsedDraft = draftId.safeParse(candidate);
  const path = parsedDraft.success ? `${base}${base.includes("?") ? "&" : "?"}draft=${parsedDraft.data}` : base;
  const next = new URLSearchParams({ next: path });
  const user = await currentUser();
  const signIn = { href: `/sign-in?${next}`, label: "Sign in with Telegram" };
  if (!user) return { requirement: {
    title: "Sign in to publish",
    message: "Sign in to keep going with this post.",
    action: signIn,
  } };
  if (user.isBanned || user.memberStatus === "rejected") return { requirement: {
    title: "Publishing is unavailable",
    message: "This account cannot publish. Contact the SimbaCasa team if you think this is a mistake.",
  } };
  if (!hasAcceptedOnboarding(user)) return { requirement: {
    title: "Finish setting up your account",
    message: "Complete your introduction and accept the House Rules before you publish.",
    action: { href: `/join?${next}`, label: "Continue account setup" },
  } };
  if (eligibleForActivation(user)) return { requirement: {
    title: "Activate your verified profile",
    message: "Your application was approved. Activate your profile to get started.",
    action: { href: `/join/activate?${next}`, label: "Activate your profile" },
  } };
  if (!isMember(user)) return { requirement: {
    title: "Your application is under review",
    message: "Our team needs to approve your application before you can publish.",
    action: { href: `/join?${next}`, label: "Check application status" },
  } };
  const needsVerification = needsIdCheckToPublish(user);
  if (publishing && needsVerification) return { requirement: {
    title: user.idCheckStatus === "submitted" ? "ID verification in review" : "Verify your identity",
    message: user.idCheckStatus === "submitted"
      ? "We’re reviewing your ID. Check your verification status before continuing with this post."
      : "Your ID needs to be verified before you can publish.",
    action: { href: `/verify?${next}`, label: "Open verification" },
  } };

  const draft = parsedDraft.success ? await getAccountDraft(user.id, parsedDraft.data) : undefined;
  if (candidate != null && (!draft?.snapshot || draft.kind !== kind)) return {
    limit: { title: "Draft unavailable", message: "Open My Posts to find your saved drafts." },
  };
  const accountDraft = draft?.snapshot ? { id: draft.id, version: draft.version, snapshot: draft.snapshot } : undefined;
  const freePosting = freePostingText() ?? undefined;
  const access = freePosting ? { freePosting } : { needsMembership: !await hasActiveMembership(getDb(), user.id, publishingNow()) };
  const member = { name: user.name, image: user.image, profileSticker: user.profileSticker };
  if (offer) {
    if (publishing && !needsVerification && await countActiveOffers(getDb(), user.id) >= MAX_ACTIVE_LISTINGS) {
      return { limit: { title: "You already have two active home offers.", message: TOO_MANY_LISTINGS } };
    }
    return { ready: { ownerId: user.id, ...access, member, path, accountDraft, hasDirectContact: hasContact(user), aiEnabled: isAiConfigured(), ownPlaces: [] } };
  }
  if (publishing && !needsVerification && await countActiveSearches(getDb(), user.id) >= MAX_ACTIVE_SEARCHES) {
    return { limit: { title: "You already have two active home searches.", message: TOO_MANY_SEARCHES } };
  }
  return { ready: { ownerId: user.id, ...access, member, path, accountDraft, hasDirectContact: hasContact(user), aiEnabled: isAiConfigured(), ownPlaces: await ownPublishedPlaces(user.id), notificationConnection: knownNotificationConnection(user, path), searchAlerts: await searchAlertOptions(user) } };
}
