const responses = [
  { key: "absolutely", label: "Would stay again", colour: "text-petrol" },
  { key: "maybe", label: "Maybe", colour: "text-[#85601e]" },
  { key: "no", label: "Would not stay again", colour: "text-[#985441]" },
] as const;

export type ResponseKey = typeof responses[number]["key"];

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

const personalColours = {
  absolutely: "bg-[var(--pastel-seafoam,#a8cdc0)]",
  maybe: "bg-[var(--pastel-butter,#f4dfa1)]",
  no: "bg-[var(--pastel-peach,#eac1a5)]",
};

const personalLabels = {
  absolutely: "Would share a home again",
  maybe: "Maybe",
  no: "Would not share a home again",
};

export function experienceCounts(reviews: readonly { recommendation: ResponseKey }[]) {
  const counts = { absolutely: 0, maybe: 0, no: 0 };
  for (const review of reviews) counts[review.recommendation]++;
  return counts;
}

export function ExperienceBreakdown({ counts, personal = false }: { counts: Record<ResponseKey, number>; personal?: boolean }) {
  if (personal) return (
    <ul className="mt-3 grid gap-2 sm:grid-cols-3">
      {responses.map(({ key }) => (
        <li key={key} className={`grid grid-cols-[auto_auto_1fr] items-center gap-2 border border-petrol/45 px-3 py-2 text-sm text-petrol sm:grid-cols-[auto_1fr] ${personalColours[key]}`}>
          <ResponseIcon response={key} />
          <span className="font-serif text-2xl font-semibold leading-none tabular-nums">{counts[key]}</span>
          <span className="sm:col-span-2">{personalLabels[key]}</span>
        </li>
      ))}
    </ul>
  );
  return (
  <ul className="experience-breakdown mt-3 space-y-1.5 text-sm">
    {responses.map(({ key, label, colour }) => (
      <li key={key} className={`grid grid-cols-[1.125rem_auto_1fr] items-center gap-2 ${colour}`}>
        <ResponseIcon response={key} />
        <span className="font-semibold tabular-nums">{counts[key]}</span>
        <span>· {label}</span>
      </li>
    ))}
  </ul>
  );
}
