import { hasAcceptedOnboarding } from "@/lib/onboarding-progress";
import { RetroError } from "@/components/v6/retro-error";
import { redirect } from "next/navigation";
import { currentUser, isMember, needsIdCheckToPublish } from "@/lib/session";
import { hasContact } from "@/lib/contact";
import Link from "next/link";
import { ListingForm } from "@/components/listing-form";
import { isAiConfigured } from "@/lib/listing-draft";
import { activeListingCount, MAX_ACTIVE_LISTINGS, TOO_MANY_LISTINGS } from "@/lib/listings";

export const dynamic = "force-dynamic";
export const metadata = { title: "Post a place · SimbaCasa" };

export default async function NewListingPage() {
  const user = await currentUser();
  if (!user) redirect("/sign-in?next=/new");
  if (!isMember(user) || !hasAcceptedOnboarding(user)) redirect("/join?next=/new");
  // A listing nobody can reply to is useless, so the handle comes first.
  if (!hasContact(user)) redirect("/profile?next=/new");
  // Publishing an offer or a search needs an ID an admin has checked.
  if (needsIdCheckToPublish(user)) redirect("/verify?next=/new");

  return (
    <div className="mx-auto max-w-2xl px-5 pt-4 pb-10 sm:pt-10">
      <div>
        {await activeListingCount(user.id) >= MAX_ACTIVE_LISTINGS ? (
          <RetroError title="Home limit reached">
            <h1 className="sr-only">Home limit reached</h1>
            <p>{TOO_MANY_LISTINGS}</p>
            <Link href="/my-listings" className="btn btn-secondary mt-3">Manage My Posts</Link>
          </RetroError>
        ) : (
          <ListingForm aiEnabled={isAiConfigured()} />
        )}
      </div>
    </div>
  );
}
