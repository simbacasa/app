import { withMyPostsOrigin } from "@/lib/my-posts-navigation";
import { notFound, redirect } from "next/navigation";
import { BackLink } from "@/components/v6/back-link";
import { currentUser } from "@/lib/session";
import { feedbackStay, FEEDBACK_EDIT_DAYS } from "@/lib/stay-feedback";
import { formatDay, todayInBerlin } from "@/lib/dates";
import { StayFeedbackForm } from "@/components/stay-feedback-form";

export const dynamic = "force-dynamic";
export const metadata = { title: "How did the stay go? · SimbaCasa" };

/** Private feedback after a stay (docs/STAY_FEEDBACK.md). The bot reminder links here. */
export default async function StayFeedbackPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ from?: string }> }) {
  const [route, { from }] = await Promise.all([params, searchParams]);
  const id = Number(route.id);
  const postsHref = withMyPostsOrigin("/my-listings", from);
  const user = await currentUser();
  if (!user) redirect(`/sign-in?${new URLSearchParams({ next: withMyPostsOrigin(`/stays/${id}/feedback`, from) })}`);

  const stay = Number.isInteger(id) ? await feedbackStay(id, user.id) : null;
  if (!stay) notFound();
  const name = stay.other.name ?? (stay.asHost ? "your guest" : "your host");

  return (
    <div className="mx-auto max-w-xl px-4 py-8">
      <div className="mb-2"><BackLink href={postsHref}>Back to My Posts</BackLink></div>
      <h1 className="v3-title text-[clamp(1.75rem,1.4rem+1.4vw,2.25rem)]">How did the stay with {name} go?</h1>
      <p className="mt-2 text-[0.9375rem] text-ink-muted">
        {stay.asHost ? "Your guest at" : "Your stay at"} {stay.listingTitle}
        {stay.endsOn !== null && <>, until {formatDay(stay.endsOn)}</>}
      </p>

      <div className="mt-6">
        {stay.canAnswer ? (
          <>
            {stay.mine && (
              <p className="mb-4 text-[0.9375rem] text-ink">
                Thanks, we have your answer. You can change it for {FEEDBACK_EDIT_DAYS} days.
              </p>
            )}
            <StayFeedbackForm stayId={stay.id} initial={stay.mine} onSavedHref={withMyPostsOrigin("/my-listings?feedback=sent", from)} />
          </>
        ) : stay.mine ? (
          <p className="text-[0.9375rem] text-ink">Thanks, the SimbaCasa team has your answer.</p>
        ) : stay.endsOn !== null && stay.endsOn > todayInBerlin() ? (
          <p className="text-[0.9375rem] text-ink">You can tell us from {formatDay(stay.endsOn)}, when the stay ends.</p>
        ) : (
          <p className="text-[0.9375rem] text-ink">This one has closed: we only ask in the month after a stay.</p>
        )}
      </div>
    </div>
  );
}
