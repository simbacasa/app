import { searchAlertOptions } from "@/lib/search-alert-settings";
import { myPostsOrigin, withMyPostsOrigin } from "@/lib/my-posts-navigation";
import { SavedPostEditor } from "@/components/saved-post-editor";
import { ownPublishedPlaces } from "@/lib/swap";
import { notFound, redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { getRequest } from "@/lib/requests";
import { RequestForm } from "@/components/request-form";
import { DeleteButton } from "@/components/delete-button";

export const dynamic = "force-dynamic";
export const metadata = { title: "Edit request · SimbaCasa" };

export default async function EditRequestPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ from?: string; lang?: string }> }) {
  const [route, query] = await Promise.all([params, searchParams]);
  const id = Number(route.id);
  const from = myPostsOrigin(query.from);
  const postsHref = withMyPostsOrigin("/my-listings", from);
  if (!Number.isInteger(id)) notFound();

  const user = await currentUser();
  if (!user) redirect(`/sign-in?${new URLSearchParams({ next: withMyPostsOrigin(`/requests/${id}/edit`, from) })}`);

  const request = await getRequest(id);
  if (!request || request.seekerId !== user.id) notFound();

  if (request.status === "hidden") redirect(withMyPostsOrigin(`/requests/${id}${query.lang === "de" ? "?lang=de" : ""}`, from));

  return (
    <SavedPostEditor title="Edit home search" back={postsHref} de={query.lang === "de"}>
      <div className="mt-5">
        <DeleteButton returnHref={postsHref} endpoint={`/api/requests/${request.id}`} what="request" />
      </div>
      <div className="mt-8">
        <RequestForm searchAlerts={searchAlertOptions(user)} fromMyPosts={from} existing={request} ownPlaces={await ownPublishedPlaces(user.id)} />
      </div>
    </SavedPostEditor>
  );
}
