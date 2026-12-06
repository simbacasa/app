/**
 * Offer or search: the one thing that differs between the two kinds of post.
 * Same size, same colour, same place on the card, so neither side ranks above
 * the other. A person may be looking today and hosting tomorrow.
 */
export function PostKind({ kind, className = "" }: { kind: "offer" | "search"; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 text-petrol text-[0.6875rem] font-semibold tracking-[0.1em] uppercase ${className}`}>
      {kind === "offer" ? (
        // A doorway: someone has a home to share.
        <svg viewBox="0 0 12 12" width={12} height={12} aria-hidden>
          <path d="M2 11V5.2L6 2l4 3.2V11M4.7 11V7.6h2.6V11" fill="none" stroke="currentColor"
                strokeWidth={1.3} strokeLinejoin="round" strokeLinecap="round" />
        </svg>
      ) : (
        // A person: someone is introducing themselves.
        <svg viewBox="0 0 12 12" width={12} height={12} aria-hidden>
          <circle cx={6} cy={4} r={2.1} fill="none" stroke="currentColor" strokeWidth={1.3} />
          <path d="M2 11c.5-2.3 2-3.5 4-3.5s3.5 1.2 4 3.5" fill="none" stroke="currentColor"
                strokeWidth={1.3} strokeLinecap="round" />
        </svg>
      )}
      {kind === "offer" ? "Home offer" : "Home search"}
    </span>
  );
}
