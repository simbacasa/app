import { Avatar } from "@/components/avatar";
import { fromDayNumber } from "@/lib/dates";
import type { publishedExperiences } from "@/lib/home-sharing-experiences";

type Review = Awaited<ReturnType<typeof publishedExperiences>>[number];

export function ExperienceStories({ reviews, hostName, showAll = false }: { reviews: readonly Review[]; hostName?: string; showAll?: boolean }) {
  if (!reviews.length) return null;
  return <>
    <div className="mt-3 space-y-3">
      {(showAll ? reviews : reviews.slice(0, 3)).map(review => <ExperienceStory review={review} hostName={hostName} key={review.id} />)}
    </div>
    {!showAll && reviews.length > 3 && <details className="mt-3">
      <summary className="v6-link min-h-11 cursor-pointer">See all experiences</summary>
      <div className="space-y-3">
        {reviews.slice(3).map(review => <ExperienceStory review={review} hostName={hostName} key={review.id} />)}
      </div>
    </details>}
  </>;
}

function ExperienceStory({ review, hostName }: { review: Review; hostName?: string }) {
  const month = new Date(fromDayNumber(review.end_day)).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
  const recommendation = { absolutely: "Would share a home again.", maybe: "Might share a home again.", no: "Would not share a home again." };
  const stayRecommendation = hostName ? {
    absolutely: `Would stay with ${hostName} again.`,
    maybe: `Might stay with ${hostName} again.`,
    no: `Would not stay with ${hostName} again.`,
  } : recommendation;
  return <article className="border border-line bg-paper p-3">
    <div className="flex items-center gap-3">
      <div className={`shrink-0 border border-line bg-surface p-1 pb-2 ${hostName ? "-rotate-3" : ""}`}><Avatar name={review.author_name} image={review.author_image} size={32} /></div>
      <p className="text-sm">{review.author_name || "A member"}{!hostName && (review.by_host ? " · Hosted this member" : " · Stayed at their home")} · {month}</p>
    </div>
    {review.body && <p className="mt-2 whitespace-pre-wrap break-words">{review.body}</p>}
    <p className="mt-2 text-sm font-medium">{stayRecommendation[review.recommendation]}</p>
  </article>;
}
