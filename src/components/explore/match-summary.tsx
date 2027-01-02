import { PostEditLink } from "@/components/post-edit-link";
import { matchLevel, matchStatus, type MatchAgainst } from "@/lib/match-level";

export function MatchSummary({ fit, unknown, reasons = [], label, against, editHref, locale = "en" }: {
  fit: number;
  unknown?: boolean;
  reasons?: string[];
  label?: string | null;
  against: MatchAgainst;
  /** Where the reader adds what their own post leaves out. */
  editHref?: string | null;
  locale?: "en" | "de";
}) {
  const status = matchStatus(matchLevel(fit, unknown), against, locale);
  return label || reasons.length > 0 ? (
    <details className="text-sm text-petrol">
      <summary className="min-h-8 cursor-pointer content-center font-medium">{status}</summary>
      {reasons.length > 0 && <ul className="space-y-0.5 text-ink-muted">{reasons.map((reason, i) => <li key={i}>{reason}</li>)}</ul>}
      {editHref && <p><PostEditLink href={editHref} className="v6-link action-text inline-flex min-h-11 items-center">{locale === "de" ? "Beitrag bearbeiten" : "Edit your post"}</PostEditLink></p>}
      {label && <p className="text-ink-muted [overflow-wrap:anywhere]">{label}</p>}
    </details>
  ) : <p className="text-sm font-medium text-petrol">{status}</p>;
}
