import Link from "next/link";
import { ProfileSticker } from "@/components/profile-sticker";
import { ResponseIcon } from "@/components/experience-breakdown";
import { ExperienceStoriesDialog } from "@/components/experience-stories-dialog";
import { fromDayNumber } from "@/lib/dates";
import type { publishedExperiences } from "@/lib/home-sharing-experiences";

type Review = Awaited<ReturnType<typeof publishedExperiences>>[number];

export function ExperienceStories({ reviews, hostName, showAll = false, ownProfile = false }: {
  reviews: readonly Review[]; hostName?: string; showAll?: boolean; ownProfile?: boolean;
}) {
  if (!reviews.length) return null;
  const stories = (entries: readonly Review[]) => entries.map(review =>
    <ExperienceStory review={review} hostName={hostName} ownProfile={ownProfile} key={review.id} />);
  return <>
    <div className="mt-4 space-y-4 sm:space-y-5">{stories(showAll ? reviews : reviews.slice(0, 3))}</div>
    {!showAll && reviews.length > 3 && (
      <ExperienceStoriesDialog count={reviews.length}>
        <div className="space-y-4 sm:space-y-5">{stories(reviews)}</div>
      </ExperienceStoriesDialog>
    )}
  </>;
}

function ExperienceStory({ review, hostName, ownProfile }: { review: Review; hostName?: string; ownProfile: boolean }) {
  const month = new Date(fromDayNumber(review.end_day)).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
  const recommendation = hostName ? {
    absolutely: `Would stay with ${hostName} again.`,
    maybe: `Might stay with ${hostName} again.`,
    no: `Would not stay with ${hostName} again.`,
  } : {
    absolutely: "Would share a home again.",
    maybe: "Might share a home again.",
    no: "Would not share a home again.",
  };
  const author = review.author_name || "A member";
  const role = review.by_host
    ? ownProfile ? "Hosted you" : "Hosted this member"
    : ownProfile ? "Stayed at your home" : "Stayed at their home";
  return <article className="grid min-w-0 grid-cols-[minmax(0,4.75rem)_minmax(0,1fr)] items-start gap-3 bg-paper px-2 py-3 sm:grid-cols-[minmax(0,8.5rem)_minmax(0,1fr)] sm:gap-5 sm:px-4">
    <Link href={`/members/${encodeURIComponent(review.author_id)}`} aria-label={`View ${author}’s profile`} className="block min-w-0">
      <ProfileSticker size="medium" singleLineName name={author} image={review.author_image} preferences={review.author_sticker} />
    </Link>
    <div className="contents sm:block sm:min-w-0 sm:space-y-2">
      <p className="min-w-0 self-center font-retro text-lg leading-tight text-ink-muted [overflow-wrap:anywhere]">{hostName ? "Stayed at this home" : role} · {month}</p>
      <div className="col-span-2 min-w-0 space-y-2 [overflow-wrap:anywhere]">
        {review.body && <blockquote className="whitespace-pre-wrap font-serif leading-relaxed text-petrol">{review.body}</blockquote>}
        <p className="flex items-start gap-2 text-sm text-petrol">
          <span className="mt-0.5 shrink-0"><ResponseIcon response={review.recommendation} /></span>
          {recommendation[review.recommendation]}
        </p>
      </div>
    </div>
  </article>;
}
