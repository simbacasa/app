import { myPostsOrigin, withMyPostsOrigin } from "@/lib/my-posts-navigation";
import { BackLink } from "@/components/v6/back-link";
import { ownPublishedPlaces } from "@/lib/swap";
import { notFound, redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { getRequest } from "@/lib/requests";
import { RequestForm } from "@/components/request-form";
import { DeleteButton } from "@/components/delete-button";

export const dynamic = "force-dynamic";
export const metadata = { title: "Edit request · SimbaCasa" };

export default async function EditRequestPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ from?: string }> }) {
  const [route, query] = await Promise.all([params, searchParams]);
  const id = Number(route.id);
  const from = myPostsOrigin(query.from);
  const postsHref = withMyPostsOrigin("/my-listings", from);
  if (!Number.isInteger(id)) notFound();

  const user = await currentUser();
  if (!user) redirect(`/sign-in?${new URLSearchParams({ next: withMyPostsOrigin(`/requests/${id}/edit`, from) })}`);

  const request = await getRequest(id);
  if (!request || request.seekerId !== user.id) notFound();

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <div className="mb-2"><BackLink href={postsHref}>Back to My Posts</BackLink></div>
      <h1 className="text-2xl font-medium tracking-tight">Edit request</h1>
      <div className="mt-5">
        <DeleteButton returnHref={postsHref} endpoint={`/api/requests/${request.id}`} what="request" />
      </div>
      <div className="mt-8">
        <RequestForm fromMyPosts={from} existing={request} ownPlaces={await ownPublishedPlaces(user.id)} />
      </div>
    </div>
  );
}
