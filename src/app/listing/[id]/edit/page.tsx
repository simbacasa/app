import { redactPropertyAddress } from "@/lib/property-address";
import { myPostsOrigin, withMyPostsOrigin } from "@/lib/my-posts-navigation";
import { SavedPostEditor } from "@/components/saved-post-editor";
import { notFound, redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { getListing } from "@/lib/listings";
import { ListingForm } from "@/components/listing-form";
import { DeleteButton } from "@/components/delete-button";

export const dynamic = "force-dynamic";

export default async function EditListingPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ from?: string; lang?: string }> }) {
  const [route, query] = await Promise.all([params, searchParams]);
  const id = Number(route.id);
  const from = myPostsOrigin(query.from);
  const postsHref = withMyPostsOrigin("/my-listings", from);
  if (!Number.isInteger(id)) notFound();

  const user = await currentUser();
  if (!user) redirect(`/sign-in?${new URLSearchParams({ next: withMyPostsOrigin(`/listing/${id}/edit`, from) })}`);

  const listing = await getListing(id);
  if (!listing) notFound();
  if (listing.hostId !== user.id) notFound();

  const { address: _address, lat: _lat, lng: _lng, correctionBaseline: _baseline, ...editable } = listing;

  if (listing.status === "hidden") redirect(withMyPostsOrigin(`/listing/${id}${query.lang === "de" ? "?lang=de" : ""}`, from));

  return (
    <SavedPostEditor title="Edit home offer" back={postsHref} de={query.lang === "de"}>
      <div className="mt-5">
        <DeleteButton returnHref={postsHref} endpoint={`/api/listings/${listing.id}`} what="place" />
      </div>
      <div className="mt-8">
        <ListingForm fromMyPosts={from} existing={{
          ...editable,
          title: redactPropertyAddress(listing.title),
          description: listing.description ? redactPropertyAddress(listing.description) : null,
          summary: listing.summary ? redactPropertyAddress(listing.summary) : null,
        }} />
      </div>
    </SavedPostEditor>
  );
}
