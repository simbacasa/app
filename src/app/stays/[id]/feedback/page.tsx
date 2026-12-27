import { withMyPostsOrigin } from "@/lib/my-posts-navigation";
import { notFound, redirect } from "next/navigation";
import { BackLink } from "@/components/v6/back-link";
import { currentUser, isMember } from "@/lib/session";
import { feedbackStay, FEEDBACK_EDIT_DAYS } from "@/lib/stay-feedback";
import { formatDay, todayInBerlin } from "@/lib/dates";
import { StayFeedbackForm } from "@/components/stay-feedback-form";

export const dynamic = "force-dynamic";
export const metadata = { title: "How did the stay go? · SimbaCasa" };

/** Private feedback after a stay (docs/STAY_FEEDBACK.md). The bot reminder links here. */
export default async function StayFeedbackPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ from?: string; concern?: string }> }) {
  const [route, { from, concern }] = await Promise.all([params, searchParams]);
  const id = Number(route.id);
  const postsHref = withMyPostsOrigin("/my-listings", from);
  const user = await currentUser();
  if (!user) redirect(`/sign-in?${new URLSearchParams({ next: withMyPostsOrigin(`/stays/${id}/feedback`, from) })}`);

  const confidential = concern === "1";
  if (confidential && (!isMember(user) || user.isBanned)) notFound();
  const stay = Number.isInteger(id) ? await feedbackStay(id, user.id, new Date(), confidential) : null;
  if (!stay) notFound();
  const name = stay.other.name ?? "the other member";

  return (
    <div className="mx-auto max-w-xl px-4 py-8">
      <div className="mb-2"><BackLink href={postsHref}>Back to My Posts</BackLink></div>
      <h1 className="v3-title text-[clamp(1.75rem,1.4rem+1.4vw,2.25rem)]">{confidential ? "Something didn’t feel right?" : `How did the stay with ${name} go?`}</h1>
      <p className="mt-2 text-[0.9375rem] text-ink-muted">
        Arrangement for {stay.listingTitle}
        {stay.endsOn !== null && <>, until {formatDay(stay.endsOn)}</>}
      </p>

      <div className="mt-6">
        {stay.canAnswer ? (
          <>
            {stay.earlier.length > 0 && <section className="mb-5" aria-labelledby="earlier">
              <h2 id="earlier" className="text-[0.9375rem] font-medium text-ink">Our team has your {stay.earlier.length === 1 ? "message" : "messages"}</h2>
              <ul className="mt-2 space-y-2">{stay.earlier.map((message) => <li key={message.createdAt.getTime()} className="border border-line bg-paper p-3 text-sm">
                <p className="whitespace-pre-wrap break-words">{message.note}</p>
                <p className="mt-1 text-ink-muted">Sent {formatDay(todayInBerlin(message.createdAt))}</p>
              </li>)}</ul>
              <p className="mt-3 text-[0.9375rem]">Is there something new? You can write to us again.</p>
            </section>}
            {stay.mine && (
              <p className="mb-4 text-[0.9375rem] text-ink">
                Thanks, we have your answer. You can change it for {FEEDBACK_EDIT_DAYS} days.
              </p>
            )}
            <StayFeedbackForm stayId={stay.id} initial={stay.mine} concern={confidential} onSavedHref={withMyPostsOrigin("/my-listings?feedback=sent", from)} />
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
