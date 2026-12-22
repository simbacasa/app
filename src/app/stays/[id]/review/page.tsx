import { withMyPostsOrigin } from "@/lib/my-posts-navigation";
import { BackLink } from "@/components/v6/back-link";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { currentUser } from "@/lib/session";
import { reviewsEnabled } from "@/lib/pilot-flags";
import { hasReviewed, reviewOpen, stayForReview, REVIEW_MAX, REVIEW_MIN } from "@/lib/stays";
import { formatDay } from "@/lib/dates";
import { ProfileSticker } from "@/components/profile-sticker";
import { ReviewForm } from "@/components/review-form";

export const dynamic = "force-dynamic";
export const metadata = { title: "Write a review · SimbaCasa" };

export default async function ReviewPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ from?: string }> }) {
  if (!reviewsEnabled()) notFound();
  const [route, { from }] = await Promise.all([params, searchParams]);
  const id = Number(route.id);
  const postsHref = withMyPostsOrigin("/my-listings", from);
  const user = await currentUser();
  if (!user) redirect(`/sign-in?${new URLSearchParams({ next: withMyPostsOrigin(`/stays/${id}/review`, from) })}`);

  const stay = Number.isInteger(id) ? await stayForReview(id, user.id) : null;
  if (!stay || stay.arrangementId) notFound();
  const name = stay.other.name ?? "the other member";

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <div className="mb-2"><BackLink href={postsHref}>Back to My Posts</BackLink></div>
      <h1 className="text-2xl font-medium tracking-tight">Write a review</h1>
      <div className="mt-4 flex items-center gap-3">
        <ProfileSticker size="compact" singleLineName name={name} image={stay.other.image} preferences={stay.other.profileSticker} />
        <div className="min-w-0">
          <p className="text-sm text-ink-soft">
            Arrangement for {stay.listingTitle}
          </p>
        </div>
      </div>

      <div className="mt-6">
        {await hasReviewed(stay.id, user.id) ? (
          <p className="card p-5 text-ink-soft">You&apos;ve already reviewed this stay. <Link href={`/members/${stay.other.id}`} className="underline underline-offset-2">See it on their profile</Link></p>
        ) : !reviewOpen(stay) ? (
          <p className="card p-5 text-ink-soft">
            You can write a review from {stay.endsOn !== null ? formatDay(stay.endsOn) : "the end of the stay"}.
          </p>
        ) : (
          <ReviewForm returnHref={postsHref} stayId={stay.id} min={REVIEW_MIN} max={REVIEW_MAX} otherName={name} />
        )}
      </div>
    </div>
  );
}
