import { searchAlertOptions } from "@/lib/search-alert-settings";
import { myPostsOrigin, postEditorHref, postEditorReturn, withMyPostsOrigin } from "@/lib/my-posts-navigation";
import { SavedPostEditor } from "@/components/saved-post-editor";
import { ownPublishedPlaces } from "@/lib/swap";
import { notFound, redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { getRequest } from "@/lib/requests";
import { EditAccessNote } from "@/components/edit-access-note";
import { isLaunchEntitled } from "@/lib/publication-entitlement";
import { RequestForm } from "@/components/request-form";
import { DeleteButton } from "@/components/delete-button";

export const dynamic = "force-dynamic";
export const metadata = { title: "Edit home search · SimbaCasa" };

export default async function EditRequestPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ from?: string; lang?: string; return?: string }> }) {
  const [route, query] = await Promise.all([params, searchParams]);
  const id = Number(route.id);
  const from = myPostsOrigin(query.from);
  const postsHref = withMyPostsOrigin("/my-posts", from);
  const back = postEditorReturn(`/requests/${id}`, from, query.return, query.lang === "de");
  const context = query.return === "posts" || query.return === "profile" ? query.return : "detail";
  if (!Number.isInteger(id)) notFound();

  const user = await currentUser();
  if (!user) redirect(`/sign-in?${new URLSearchParams({ next: postEditorHref(`/requests/${id}`, from, context, query.lang === "de") })}`);

  const request = await getRequest(id);
  if (!request || request.seekerId !== user.id) notFound();

  if (request.status === "hidden") redirect(withMyPostsOrigin(`/requests/${id}${query.lang === "de" ? "?lang=de" : ""}`, from));

  return (
    <SavedPostEditor title="Edit home search" back={back} de={query.lang === "de"}>
      <EditAccessNote userId={user.id} kind="search" id={id} active={request.status === "open"}
        launchEntitled={await isLaunchEntitled("search", id)} />
      <div className="mt-8">
        <RequestForm searchAlerts={await searchAlertOptions(user)} fromMyPosts={from} returnHref={back} existing={request} ownPlaces={await ownPublishedPlaces(user.id)} />
      </div>
      <div className="mt-6">
        <DeleteButton secondary returnHref={postsHref} endpoint={`/api/requests/${request.id}`} what="search" />
      </div>
    </SavedPostEditor>
  );
}
