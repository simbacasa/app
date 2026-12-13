import Link from "next/link";
import { Avatar } from "@/components/avatar";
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
    <div className="mt-3 space-y-3">{stories(showAll ? reviews : reviews.slice(0, 3))}</div>
    {!showAll && reviews.length > 3 && (
      <ExperienceStoriesDialog count={reviews.length}>
        <div className="space-y-3">{stories(reviews)}</div>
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
  const identity = <>
    <span className="block shrink-0 -rotate-3"><Avatar name={author} image={review.author_image} size={72} /></span>
    <h3 className="v6-h2 text-petrol group-hover:underline">{author}</h3>
  </>;
  const role = review.by_host
    ? ownProfile ? "Hosted you" : "Hosted this member"
    : ownProfile ? "Stayed at your home" : "Stayed at their home";
  return <article className="min-w-0 border border-petrol/30 bg-paper p-4 sm:p-5">
    {hostName ? <div className="flex items-center gap-3">{identity}</div> : (
      <Link href={`/members/${encodeURIComponent(review.author_id)}`} className="group inline-flex items-center gap-3 [overflow-wrap:anywhere]">
        {identity}
      </Link>
    )}
    <p className="mt-2 text-sm text-ink-muted">{hostName ? month : `${role} · ${month}`}</p>
    {review.body && <p className="mt-3 whitespace-pre-wrap break-words italic leading-relaxed">{review.body}</p>}
    <p className="mt-3 flex items-center gap-2 text-sm font-medium text-petrol">
      <span className="shrink-0"><ResponseIcon response={review.recommendation} /></span>
      {recommendation[review.recommendation]}
    </p>
  </article>;
}
