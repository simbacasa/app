import type { reports, reviews } from "@/db/schema";
import { reviewRemovalReasons, SIDE_MAX } from "@/lib/experience-questions";

const recommendations = { absolutely: "Absolutely", maybe: "Maybe", no: "No" };

/** What HQ needs to decide about a reported review: the review, the writer's side, then remove or keep. */
export function ReviewReport({ report, review, canDecide }: {
  report: Pick<typeof reports.$inferSelect, "id" | "stayDenied" | "writerQuestion" | "writerAskedAt" | "writerSide">;
  review: Pick<typeof reviews.$inferSelect, "authorId" | "body" | "reply" | "recommendation" | "hiddenAt">;
  canDecide: boolean;
}) {
  const hidden = (action: string) => <>
    <input type="hidden" name="report" value={report.id} />
    <input type="hidden" name="action" value={action} />
  </>;
  return <div className="mt-3 max-w-prose space-y-4 text-sm">
    {report.stayDenied && <p className="font-medium">They say this stay never took place.{review.hiddenAt && " The review is hidden until you decide."}</p>}
    <div>
      <p className="font-medium">The review</p>
      {review.recommendation && <p>Would they share a home again? {recommendations[review.recommendation]}</p>}
      <p className="mt-1 whitespace-pre-wrap break-words font-display text-base leading-relaxed">{review.body || "No text"}</p>
      {review.reply && <p className="mt-1 whitespace-pre-wrap break-words">Reply: {review.reply}</p>}
    </div>
    {!review.authorId ? <p>The writer deleted their account, so we can’t ask them.</p>
      : report.writerAskedAt ? <div>
        <p className="font-medium">The writer’s side</p>
        <p className="whitespace-pre-wrap break-words text-ink-muted">We asked: {report.writerQuestion}</p>
        <p className="whitespace-pre-wrap break-words">{report.writerSide || "No answer yet."}</p>
      </div>
      : canDecide && <form method="post" action="/api/admin/review-reports">
        {hidden("ask")}
        <label className="block">Question for the writer<textarea name="question" className="field" rows={2} maxLength={SIDE_MAX} required
          defaultValue={report.stayDenied ? "Did this stay take place? Please tell us what shows it." : "What happened from your point of view?"} /></label>
        <button className="btn btn-secondary mt-2">Ask for their side</button>
      </form>}
    {canDecide && <div className="flex flex-wrap items-end gap-3">
      <form method="post" action="/api/admin/review-reports" className="flex flex-wrap items-end gap-2">
        {hidden("remove")}
        <label className="block">Reason<select name="reason" className="field" required defaultValue="">
          <option value="" disabled>Select a reason</option>
          {Object.entries(reviewRemovalReasons).map(([key, { hq }]) => <option key={key} value={key}>{hq}</option>)}
        </select></label>
        <button className="btn btn-secondary">Remove review</button>
      </form>
      <form method="post" action="/api/admin/review-reports">{hidden("keep")}<button className="btn btn-primary">Keep review</button></form>
      <p className="basis-full text-ink-muted">We tell both members what you decided and why.</p>
    </div>}
  </div>;
}
