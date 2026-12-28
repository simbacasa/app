export type ResponseKey = "absolutely" | "maybe" | "no";
const responses = ["absolutely", "maybe", "no"] as const satisfies readonly ResponseKey[];

export function ResponseIcon({ response }: { response: ResponseKey }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" width="18" height="18" shapeRendering="crispEdges">
      {response === "maybe" ? (
        <path fill="currentColor" d="M3 2h10v1h2v10h-2v1H3v-1H1V3h2zm0 2v8h10V4zm2 3h6v2H5z" fillRule="evenodd" />
      ) : (
        <path fill="currentColor" transform={response === "no" ? "translate(0 16) scale(1 -1)" : undefined}
          d="M1 7h3v7H1zm4 0h1V6h1V4h1V1h3v1h1v3h-1v2h4v4h-1v2h-1v1H5z" />
      )}
    </svg>
  );
}

const openings: Record<ResponseKey, string> = { absolutely: "Would", maybe: "Might", no: "Would not" };

/**
 * An answer in words that name the person it is about, or "you". `as` is what that person was in the stay:
 * the host someone stayed with, the guest someone hosted, or both over several stays.
 */
export function againLabel(response: ResponseKey, name: string, as: "host" | "guest" | "both") {
  return `${openings[response]} ${{ host: "stay with", guest: "host", both: "share a home with" }[as]} ${name} again`;
}

export function experienceCounts(reviews: readonly { recommendation: ResponseKey }[]) {
  const counts = { absolutely: 0, maybe: 0, no: 0 };
  for (const review of reviews) counts[review.recommendation]++;
  return counts;
}

/** With one or two reviews, totals would only repeat them and weigh each one too heavily. */
const totalsFrom = 3;

export function ExperienceBreakdown({ counts, name, as }: { counts: Record<ResponseKey, number>; name: string; as: "host" | "both" }) {
  if (counts.absolutely + counts.maybe + counts.no < totalsFrom) return null;
  return (
    <ul className="mt-3 flex flex-col gap-y-2 text-ink-soft">
      {responses.filter(key => counts[key] > 0).map(key => (
        <li key={key} className="grid grid-cols-[auto_auto_1fr] items-center gap-1.5 text-sm leading-tight">
          <ResponseIcon response={key} />
          <span className="font-retro text-lg leading-none tabular-nums">{counts[key]}</span>
          <span>{againLabel(key, name, as)}</span>
        </li>
      ))}
    </ul>
  );
}
