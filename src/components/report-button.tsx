"use client";

import { useId, useState, type FormEvent } from "react";
import { RetroDialog } from "@/components/v6/retro-dialog";
import { RetroError } from "@/components/v6/retro-error";
import { reportCategoriesByKind, reportCategoryLabel, type ReportCategory, type ReportKind } from "@/lib/report-categories";

export function ReportButton(props: (
  { listingId: number; kind?: ReportKind } | { reviewId: number; kind: "review" } | { memberId: string; kind: "member" }
) & { locale?: "en" | "de" }) {
  const { kind = "offer", locale = "en" } = props;
  const member = "memberId" in props;
  const de = locale === "de";
  const review = "reviewId" in props;
  /** Members and reviews have no list of reasons. The details say what is wrong. */
  const inWords = member || review;
  const label = review ? "Report this review" : member ? "Report this member" : de ? "Beitrag melden" : "Report this post";
  const name = useId();
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<ReportCategory | null>(null);
  const [details, setDetails] = useState("");
  const requiresDetails = inWords || category === "other";
  const [stayDenied, setStayDenied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || (!inWords && !category) || (requiresDetails && !details.trim())) return;
    setBusy(true);
    setError(false);
    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(review ? { kind: "review", reviewId: props.reviewId, details, stayDenied } : member ? { kind: "member", memberId: props.memberId, details } : { listingId: props.listingId, kind, category, details }),
      });
      if (!response.ok) throw new Error("Report submission failed");
      setSent(true);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  return <>
    <button onClick={() => setOpen(true)} type="button" aria-haspopup="dialog"
      className="v6-link action-text inline-flex min-h-11 items-center text-sm text-ink-muted">
      {label}
    </button>
    {open && <RetroDialog title={sent || inWords ? label : de ? "Was stimmt hier nicht?" : "What's not right?"}
      closeLabel={de ? "Dialog schließen" : "Close dialog"} onClose={() => setOpen(false)} busy={busy} writing={!sent} keepsText seafoam lockScroll>
      {sent ? <p role="status">{review ? `${stayDenied ? "Thanks. We’ve hidden the review while we look into it." : "Thanks. We’ll look into it."} You’ll both hear what we decide.`
        : de ? "Danke, dass du auf unsere Community achtest." : "Thank you for looking out for our community."}</p> :
        <form onSubmit={submit} className="space-y-3">
          {review && <p className="text-sm">We remove a review if it’s fake, insulting, discriminatory, reveals private details or was used as pressure. If you just see it differently, your public reply is the place for that.</p>}
          <p className="text-sm">{review ? "Only our team reads your report. We may ask the person who wrote the review for their side, so they’ll know that you reported it." : de ? "Deine Meldung wird vertraulich geprüft." : "Your report will be reviewed confidentially."}</p>
          {kind !== "member" && kind !== "review" && <fieldset>
            <legend className="sr-only">{de ? "Grund der Meldung" : "Reporting reason"}</legend>
            {reportCategoriesByKind[kind].map(value => <label key={value} className="flex min-h-9 cursor-pointer items-center gap-2 text-sm">
              <input type="radio" name={name} value={value} required checked={category === value} onChange={() => setCategory(value)} />
              {reportCategoryLabel(value, locale, kind)}
            </label>)}
          </fieldset>}
          <label className="block">
            <span className="label">{review ? "What’s wrong with it?" : de ? "Weitere Informationen" : "Additional information"}{" "}
              <span className="font-normal text-ink-muted">{requiresDetails ? (de ? "(erforderlich)" : "(required)") : "(optional)"}</span>
            </span>
            <textarea required={requiresDetails} maxLength={1000} rows={3} className="field resize-y"
              value={details} onChange={event => setDetails(event.target.value)} />
          </label>
          {review && <label className="flex min-h-9 cursor-pointer items-center gap-2 text-sm">
            <input type="checkbox" checked={stayDenied} onChange={event => setStayDenied(event.target.checked)} />
            This stay never took place
          </label>}
          {error && <RetroError>{de ? "Die Meldung konnte nicht gesendet werden. Bitte versuche es erneut." : "Couldn't send your report. Please try again."}</RetroError>}
          <button type="submit" className="btn btn-primary" disabled={busy || (!inWords && !category) || (requiresDetails && !details.trim())}>
            {de ? "Meldung senden" : "Submit report"}
          </button>
        </form>}
    </RetroDialog>}
  </>;
}
