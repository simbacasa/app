"use client";

import { useId, useState, type FormEvent } from "react";
import { RetroDialog } from "@/components/v6/retro-dialog";
import { RetroError } from "@/components/v6/retro-error";
import { reportCategoriesByKind, reportCategoryLabel, type ReportCategory, type ReportKind } from "@/lib/report-categories";

export function ReportButton(props: (
  { listingId: number; kind?: ReportKind } | { memberId: string; kind: "member" }
) & { locale?: "en" | "de" }) {
  const { kind = "offer", locale = "en" } = props;
  const member = "memberId" in props;
  const de = locale === "de";
  const label = member ? "Report this member" : de ? "Beitrag melden" : "Report this listing";
  const name = useId();
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<ReportCategory | null>(null);
  const [details, setDetails] = useState("");
  const requiresDetails = member || category === "other";
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || (!member && !category) || (requiresDetails && !details.trim())) return;
    setBusy(true);
    setError(false);
    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(member ? { kind: "member", memberId: props.memberId, details } : { listingId: props.listingId, kind, category, details }),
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
      className="v6-link inline-flex min-h-11 items-center font-sans text-sm text-ink-muted">
      {label}
    </button>
    {open && <RetroDialog title={sent || member ? label : de ? "Was stimmt hier nicht?" : "What's not right?"}
      closeLabel={de ? "Dialog schließen" : "Close dialog"} onClose={() => setOpen(false)} busy={busy} seafoam lockScroll>
      {sent ? <p role="status">{de ? "Danke, dass du auf unsere Community achtest." : "Thank you for looking out for our community."}</p> :
        <form onSubmit={submit} className="space-y-3">
          <p className="text-sm">{de ? "Deine Meldung wird vertraulich geprüft." : "Your report will be reviewed confidentially."}</p>
          {kind !== "member" && <fieldset>
            <legend className="sr-only">{de ? "Grund der Meldung" : "Reporting reason"}</legend>
            {reportCategoriesByKind[kind].map(value => <label key={value} className="flex min-h-9 cursor-pointer items-center gap-2 text-sm">
              <input type="radio" name={name} value={value} required checked={category === value} onChange={() => setCategory(value)} />
              {kind === "offer" && value === "other"
                ? de ? "Etwas anderes, auch veraltete Verfügbarkeit" : "Something else, including outdated availability"
                : reportCategoryLabel(value, locale, kind)}
            </label>)}
          </fieldset>}
          <label className="block">
            <span className="label">{de ? "Weitere Informationen" : "Additional information"}{" "}
              <span className="font-normal text-ink-muted">{requiresDetails ? (de ? "(erforderlich)" : "(required)") : "(optional)"}</span>
            </span>
            <textarea required={requiresDetails} maxLength={1000} rows={3} className="field resize-y"
              value={details} onChange={event => setDetails(event.target.value)} />
          </label>
          {error && <RetroError>{de ? "Die Meldung konnte nicht gesendet werden. Bitte versuche es erneut." : "Couldn't send your report. Please try again."}</RetroError>}
          <button type="submit" className="btn btn-primary" disabled={busy || (!member && !category) || (requiresDetails && !details.trim())}>
            {de ? "Meldung senden" : "Submit report"}
          </button>
        </form>}
    </RetroDialog>}
  </>;
}
