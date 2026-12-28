import { myPostsOrigin, postEditorHref, postEditorReturn, withMyPostsOrigin } from "@/lib/my-posts-navigation";
import { SavedPostEditor } from "@/components/saved-post-editor";
import { notFound, redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { getListing } from "@/lib/listings";
import { approximatePin } from "@/lib/visibility";
import { EditAccessNote } from "@/components/edit-access-note";
import { isLaunchEntitled } from "@/lib/publication-entitlement";
import { ListingForm } from "@/components/listing-form";
import { DeleteButton } from "@/components/delete-button";

export const dynamic = "force-dynamic";

export default async function EditListingPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ from?: string; lang?: string; return?: string }> }) {
  const [route, query] = await Promise.all([params, searchParams]);
  const id = Number(route.id);
  const from = myPostsOrigin(query.from);
  const postsHref = withMyPostsOrigin("/my-posts", from);
  const back = postEditorReturn(`/listing/${id}`, from, query.return, query.lang === "de");
  const context = query.return === "posts" || query.return === "profile" ? query.return : "detail";
  if (!Number.isInteger(id)) notFound();

  const user = await currentUser();
  if (!user) redirect(`/sign-in?${new URLSearchParams({ next: postEditorHref(`/listing/${id}`, from, context, query.lang === "de") })}`);

  const listing = await getListing(id);
  if (!listing) notFound();
  if (listing.hostId !== user.id) notFound();

  const { address: _address, lat, lng, correctionBaseline: _baseline, ...saved } = listing;
  const editable = { ...saved, near: approximatePin({ lat, lng }), streetArea: listing.propertyDetails?.aroundStreet ? { lat, lng } : null };

  if (listing.status === "hidden") redirect(withMyPostsOrigin(`/listing/${id}${query.lang === "de" ? "?lang=de" : ""}`, from));

  return (
    <SavedPostEditor title="Edit home offer" back={back} de={query.lang === "de"}>
      <EditAccessNote userId={user.id} kind="offer" id={id} active={listing.status === "published"}
        launchEntitled={await isLaunchEntitled("offer", id)} />
      <div className="mt-8">
        <ListingForm fromMyPosts={from} returnHref={back} existing={editable} />
      </div>
      <div className="mt-6">
        <DeleteButton secondary returnHref={postsHref} endpoint={`/api/listings/${listing.id}`} what="home" />
      </div>
    </SavedPostEditor>
  );
}
