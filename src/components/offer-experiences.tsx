import { ExperienceBreakdown, experienceCounts } from "@/components/experience-breakdown";
import { ExperienceStory, type Review } from "@/components/experience-stories";
import { MoreReviews } from "@/components/more-reviews";

/** Readable straight away. Any further reviews unfold below. */
const shownAtOnce = 2;

/** What guests wrote about staying at this home, newest first. */
export function OfferExperiences({ reviews, hostName }: { reviews: readonly Review[]; hostName: string }) {
  if (!reviews.length) return null;
  const stories = (entries: readonly Review[]) => entries.map(review =>
    <ExperienceStory review={review} name={hostName} atThisHome key={review.id} />);
  const more = reviews.slice(shownAtOnce);
  return (
    <section aria-labelledby="shared-stays-title" className="min-w-0">
      <h2 id="shared-stays-title" className="v6-h2">Shared stays.</h2>
      {more.length > 0 && <p className="mt-1 text-sm text-ink-soft">{reviews.length} reviews from previous guests</p>}
      <ExperienceBreakdown counts={experienceCounts(reviews)} name={hostName} as="host" />
      <div className="-mx-2 mt-2 space-y-2">
        {stories(reviews.slice(0, shownAtOnce))}
        {more.length > 0 && <MoreReviews count={more.length}>{stories(more)}</MoreReviews>}
      </div>
    </section>
  );
}
