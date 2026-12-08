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
import { MAX_ACTIVE_SEARCHES, TOO_MANY_SEARCHES } from "@/lib/request-rules";

export const dynamic = "force-dynamic";
export const metadata = { title: "Look for a place · SimbaCasa" };

export default async function NewRequestPage() {
  const user = await currentUser();
  if (!user) redirect("/sign-in?next=/requests/new");
  if (!isMember(user) || !hasAcceptedOnboarding(user)) redirect("/join?next=/requests/new");
  // Hosts reply in chat, so the handle comes first — same as posting a place.
  if (!hasContact(user)) redirect("/profile?next=/requests/new");
  // Publishing an offer or a search needs an ID an admin has checked.
  if (needsIdCheckToPublish(user)) redirect("/verify?next=/requests/new");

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
          <RequestForm ownPlaces={await ownPublishedPlaces(user.id)} />
        )}
      </div>
    </div>
  );
}
