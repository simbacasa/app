import { hasAcceptedOnboarding } from "@/lib/onboarding-progress";
import { RetroError } from "@/components/v6/retro-error";
import { ownPublishedPlaces } from "@/lib/swap";
import { redirect } from "next/navigation";
import { currentUser, isMember, needsIdCheckToPublish } from "@/lib/session";
import { hasContact } from "@/lib/contact";
import { RequestForm } from "@/components/request-form";
import Link from "next/link";
import { getDb } from "@/db";
import { countActiveSearches } from "@/lib/post-limits";
import { readPostPrefill, searchPostHref } from "@/lib/post-prefill";
import { MAX_ACTIVE_SEARCHES, TOO_MANY_SEARCHES } from "@/lib/request-rules";

export const dynamic = "force-dynamic";
export const metadata = { title: "Look for a place · SimbaCasa" };

export default async function NewRequestPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const raw = await searchParams;
  // A search carried over from the results ("Post this search"), checked.
  const here = new URLSearchParams({ next: searchPostHref(raw) });
  const user = await currentUser();
  if (!user) redirect(`/sign-in?${here}`);
  if (!isMember(user) || !hasAcceptedOnboarding(user)) redirect(`/join?${here}`);
  // Hosts reply in chat, so the handle comes first — same as posting a place.
  if (!hasContact(user)) redirect(`/profile?${here}`);
  // Publishing an offer or a search needs an ID an admin has checked.
  if (needsIdCheckToPublish(user)) redirect(`/verify?${here}`);

  return (
    <div className="mx-auto max-w-2xl px-5 pt-4 pb-10 sm:pt-10">
      <div>
        {await countActiveSearches(getDb(), user.id) >= MAX_ACTIVE_SEARCHES ? (
          <RetroError title="Search limit reached">
            <h1 className="sr-only">Search limit reached</h1>
            <p>{TOO_MANY_SEARCHES}</p>
            <Link href="/my-listings" className="btn btn-secondary mt-3">Manage My Posts</Link>
          </RetroError>
        ) : (
          <RequestForm ownPlaces={await ownPublishedPlaces(user.id)} prefill={readPostPrefill(raw)} />
        )}
      </div>
    </div>
  );
}
