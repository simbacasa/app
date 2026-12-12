import { myPostsOrigin, withMyPostsOrigin } from "@/lib/my-posts-navigation";
import { BackLink } from "@/components/v6/back-link";
import { notFound, redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { getListing } from "@/lib/listings";
import { ListingForm } from "@/components/listing-form";
import { DeleteButton } from "@/components/delete-button";

export const dynamic = "force-dynamic";

export default async function EditListingPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ from?: string }> }) {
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

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <div className="mb-2"><BackLink href={postsHref}>Back to My Posts</BackLink></div>
      <h1 className="text-2xl font-medium tracking-tight">Edit listing</h1>
      <div className="mt-5">
        <DeleteButton returnHref={postsHref} endpoint={`/api/listings/${listing.id}`} what="place" />
      </div>
      <div className="mt-8">
        <ListingForm fromMyPosts={from} existing={listing} />
      </div>
    </div>
  );
}
