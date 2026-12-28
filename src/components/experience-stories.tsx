import Link from "next/link";
import { ProfileSticker } from "@/components/profile-sticker";
import { againLabel, ResponseIcon } from "@/components/experience-breakdown";
import { ExperienceReflection } from "@/components/experience-reflection";
import { ExperienceStoriesDialog } from "@/components/experience-stories-dialog";
import { ReviewActions } from "@/components/review-actions";
import { fromDayNumber } from "@/lib/dates";
import type { publishedExperiences } from "@/lib/home-sharing-experiences";

type Review = Awaited<ReturnType<typeof publishedExperiences>>[number];

export function ExperienceStories({ reviews, name, atThisHome = false, showAll = false, ownProfile = false }: {
  /** Who the reviews are about, or "you". */
  reviews: readonly Review[]; name: string; atThisHome?: boolean; showAll?: boolean; ownProfile?: boolean;
}) {
  if (!reviews.length) return null;
  const stories = (entries: readonly Review[]) => entries.map(review =>
    <ExperienceStory review={review} name={name} atThisHome={atThisHome} ownProfile={ownProfile} key={review.id} />);
  return <>
    <div className={`mt-2 space-y-2 ${showAll ? "" : "-mx-2"}`}>{stories(showAll ? reviews : reviews.slice(0, 3))}</div>
    {!showAll && reviews.length > 3 && (
      <ExperienceStoriesDialog count={reviews.length}>
        <div className="space-y-3">{stories(reviews)}</div>
      </ExperienceStoriesDialog>
    )}
  </>;
}

function ExperienceStory({ review, name, atThisHome, ownProfile }: { review: Review; name: string; atThisHome: boolean; ownProfile: boolean }) {
  const month = new Date(fromDayNumber(review.end_day)).toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" });
  const author = review.author_id ? review.author_name || "A member" : "Former member";
  const role = review.by_host
    ? ownProfile ? "Hosted you" : "Hosted this member"
    : ownProfile ? "Stayed at your home" : "Stayed at their home";
  const profile = review.author_id && `/members/${encodeURIComponent(review.author_id)}`;
  const sticker = <ProfileSticker name={author} image={review.author_image} preferences={review.author_sticker} showName={false} />;
  return <article data-listing-group className="grid min-w-0 max-w-2xl grid-cols-[clamp(3.75rem,21vw,6.5rem)_minmax(0,1fr)] items-start gap-2.5 px-2 py-2 sm:gap-3">
    {profile ? <Link href={profile} tabIndex={-1} aria-hidden="true" data-listing-trigger data-listing-artwork data-sticker-artwork className="block w-[68%] min-w-0">
      {sticker}
    </Link> : <div aria-hidden="true" className="w-[68%] min-w-0">{sticker}</div>}
    <div className="min-w-0 [overflow-wrap:anywhere]">
      <h3>{profile ? <Link href={profile} aria-label={`View ${author}’s profile`} data-listing-trigger data-listing-label
        className="display inline-flex min-h-7 items-center gap-1.5 text-base leading-tight text-petrol">
        {author}<span aria-hidden="true">›</span>
      </Link> : <span className="display text-base leading-tight text-petrol">{author}</span>}</h3>
      <p className="text-sm leading-snug text-ink-muted">{atThisHome ? "Stayed at this home" : role} · {month}</p>
      {review.body && <div className="mt-1 text-[.9375rem]"><ExperienceReflection text={review.body} /></div>}
      <p className="mt-1 flex items-start gap-2 text-sm text-ink-soft">
        <span className="mt-0.5 shrink-0"><ResponseIcon response={review.recommendation} /></span>
        {againLabel(review.recommendation, name, review.by_host ? "guest" : "host")}.
      </p>
      {review.reply && <div className="mt-2 pl-4 text-[.9375rem]">
        <p className="text-sm text-ink-muted">{ownProfile ? "Your reply" : `${name}’s reply`}</p>
        <ExperienceReflection text={review.reply} />
      </div>}
      {ownProfile && <ReviewActions reviewId={review.id} reply={review.reply} />}
    </div>
  </article>;
}
