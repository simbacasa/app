import { getDb } from "@/db";
import { hasContact } from "@/lib/contact";
import { isAiConfigured } from "@/lib/listing-draft";
import { MAX_ACTIVE_LISTINGS, TOO_MANY_LISTINGS } from "@/lib/listing-rules";
import { hasAcceptedOnboarding } from "@/lib/onboarding-progress";
import { postFormHref, searchPostHref } from "@/lib/post-prefill";
import { countActiveOffers, countActiveSearches } from "@/lib/post-limits";
import { MAX_ACTIVE_SEARCHES, TOO_MANY_SEARCHES } from "@/lib/request-rules";
import { currentUser, isMember, needsIdCheckToPublish } from "@/lib/session";
import { ownPublishedPlaces } from "@/lib/swap";
import type { PublishingEntry, PublishingKind } from "@/lib/publishing-types";

export async function publishingEntry(kind: PublishingKind, raw: URLSearchParams | Record<string, string | string[] | undefined>): Promise<PublishingEntry> {
  const offer = kind === "offer";
  const path = offer ? postFormHref(raw) : searchPostHref(raw);
  const next = new URLSearchParams({ next: path });
  const user = await currentUser();
  if (!user) return { redirect: `/sign-in?${next}` };
  if (!isMember(user) || !hasAcceptedOnboarding(user)) return { redirect: `/join?${next}` };
  if (!hasContact(user)) return { redirect: `/profile?${next}` };
  if (needsIdCheckToPublish(user)) return { redirect: `/verify?${next}` };

  if (offer) {
    if (await countActiveOffers(getDb(), user.id) >= MAX_ACTIVE_LISTINGS) {
      return { limit: { title: "You already have two active home offers.", message: TOO_MANY_LISTINGS } };
    }
    return { ready: { path, aiEnabled: isAiConfigured(), ownPlaces: [] } };
  }
  if (await countActiveSearches(getDb(), user.id) >= MAX_ACTIVE_SEARCHES) {
    return { limit: { title: "You already have two active home searches.", message: TOO_MANY_SEARCHES } };
  }
  return { ready: { path, aiEnabled: isAiConfigured(), ownPlaces: await ownPublishedPlaces(user.id) } };
}
