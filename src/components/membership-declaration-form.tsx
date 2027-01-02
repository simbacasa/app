"use client";
import { useId, useState } from "react";
import type { MembershipLocale } from "@/lib/membership-contract";
import { LegalLanguageSelector } from "./legal-language-selector";
import { RetroError } from "./v6/retro-error";
import { RetroDialog } from "./v6/retro-dialog";
import { useRouter } from "next/navigation";
import { leaveWindow } from "@/lib/window-history";
import Link from "next/link";
import { PixelScene } from "./pixel-scene";
import { drawGoodbyeScene, GOODBYE_SCENE_DURATION, GOODBYE_SCENE_HEIGHT, GOODBYE_SCENE_MIN_WIDTH } from "@/lib/goodbye-scene";

export type DeclarationPrefill = { name?: string; email?: string; contractRef?: string; contractLabel?: string; price?: string; expectedEnd?: string; recordedPayment?: string; paymentOutstanding?: boolean };

export function MembershipDeclarationForm({ locale, withdraw, prefill, onDismiss, onLanguageChange, inline = false, languageAbove = false }: {
  locale: MembershipLocale; withdraw: boolean; prefill?: DeclarationPrefill;
  onDismiss?: (received: boolean) => void; onLanguageChange?: (locale: MembershipLocale) => void; inline?: boolean; languageAbove?: boolean;
}) {
  const router = useRouter();
  const id = useId();
  const back = `/membership${locale === "de" ? "?lang=de" : ""}`;
  const de = locale === "de";
  const [extraordinary, setExtraordinary] = useState(false);
  const [requestedDate, setRequestedDate] = useState("");
  const [otherContract, setOtherContract] = useState(false);
  const details = otherContract ? undefined : prefill;
  const [editing, setEditing] = useState(false);
  const contractLabel = de ? "SimbaCasa-Mitgliedschaft" : "SimbaCasa Membership";
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<"missing" | "changed" | "send" | null>(null);
  const [receipt, setReceipt] = useState("");
  const [processed, setProcessed] = useState(false);
  const [hasConfirmedEmail, setHasConfirmedEmail] = useState(false);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError(null);
    if (!details?.contractRef && !details?.email && ![fields.contractRef, fields.contractDetails, fields.email].some(value => typeof value === "string" && value.trim())) {
      setError("missing");
      setBusy(false);
      return;
    }
    try {
      const result = await fetch("/api/membership/declarations", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ...fields, name: fields.name ?? prefill?.name, email: fields.email ?? prefill?.email,
          contractDetails: fields.contractDetails || (details?.contractRef ? undefined : "SimbaCasa Membership"),
          locale, useAccountDetails: Boolean(details), expectedContractRef: details?.contractRef,
          kind: withdraw ? "withdraw" : extraordinary ? "extraordinary" : "cancel",
        }),
      });
      const data = await result.json();
      if (data.code === "details-changed") { setError("changed"); return; }
      if (!result.ok || !data.receipt) throw new Error();
      setReceipt(data.receipt);
      setProcessed(data.processed === true);
      setHasConfirmedEmail(Boolean(data.emailConfirmed));
    } catch { setError("send"); }
    finally { setBusy(false); }
  }
  const title = withdraw ? (de ? "Vertrag widerrufen" : "Withdraw from Contract")
    : (de ? "Verträge hier kündigen" : "Cancel Membership");
  const dismiss = () => onDismiss ? onDismiss(Boolean(receipt)) : leaveWindow(() => router.replace(back));
  const actions = <div lang={locale} className="flex flex-wrap items-center justify-between gap-2">
    {onDismiss ? <button type="button" className="btn btn-secondary" disabled={busy} onClick={dismiss}>
      {de ? "‹ Zurück" : "‹ Back"}
    </button> : <Link href={back} className="btn btn-secondary">{de ? "‹ Zurück" : "‹ Back"}</Link>}
    {!receipt && <button className="btn btn-primary" type="submit" form={id} disabled={busy}>
      {withdraw ? (de ? "Widerruf bestätigen" : "Confirm withdrawal") : (de ? "Jetzt kündigen" : "Cancel membership now")}
    </button>}
  </div>;
  const content = (
      <div lang={locale}>
        {!receipt && inline && !languageAbove && <div className="flex justify-end">
          <LegalLanguageSelector locale={locale} disabled={busy} onChange={onLanguageChange} />
        </div>}
        {receipt ? <section role="status">
          <DeclarationGreeting headline={withdraw ? (de ? "Widerruf eingegangen" : "Withdrawal received") : (processed ? (de ? "Kündigung bestätigt" : "Cancellation processed") : (de ? "Kündigung eingegangen" : "Cancellation received"))}
            message={de ? "Danke für deine Zeit bei SimbaCasa." : "Thank you for being part of SimbaCasa."} />
          <p className="mt-2 text-sm text-ink-muted">{hasConfirmedEmail
            ? de ? "Die Eingangsbestätigung wurde per E-Mail versendet." : "We sent confirmation of receipt by email."
            : de ? "Du kannst die Eingangsbestätigung jetzt speichern." : "You can save your confirmation of receipt now."}</p>
          <p className="mt-4 whitespace-pre-wrap break-words border-y border-petrol/20 py-3 text-sm">{receipt}</p>
          <a className="btn btn-secondary mt-4" download="simbacasa.txt" href={`data:text/plain;charset=utf-8,${encodeURIComponent(receipt)}`}>
            {de ? "Erklärung speichern" : "Save your declaration"}
          </a>
        </section> : <form id={id} onSubmit={submit}>
          <h2 className="sr-only" data-membership-heading tabIndex={-1}>{title}</h2>
          <div className="divide-y divide-petrol/20 border-b border-petrol/20 *:py-3">
            {otherContract
              ? <label className="block"><span className="label">{de ? "Angaben zum Vertrag" : "Contract details"}</span>
                <input className="field" name="contractDetails" maxLength={150} required placeholder={de ? "Zum Beispiel Belegnummer" : "For example, receipt number"} />
              </label>
              : <p className="v6-h3 text-petrol">{details?.contractLabel ?? contractLabel}{details?.price ? ` · ${details.price}` : ""}</p>}
            {prefill && !editing && <div className="flex flex-wrap items-center justify-between gap-x-3 !py-1.5">
              <div className="min-w-0 break-words">
                <p>{prefill.name}</p>
                {prefill.email && <p className="break-all text-sm text-ink-muted">{prefill.email}</p>}
              </div>
              <button type="button" className="v6-link action-text min-h-11 text-sm" onClick={() => setEditing(true)}>
                {de ? "Angaben bearbeiten" : "Edit details"}
              </button>
            </div>}
            {(!prefill || editing || !prefill.name) && <label className="block">
              <span className="label">{de ? "Dein Name" : "Your name"}</span>
              <input className="field" name="name" autoComplete="name" defaultValue={prefill?.name} required maxLength={150} />
            </label>}
            {(!prefill || editing || (!prefill.email && (!details?.contractRef || otherContract))) && <label className="block">
              <span className="label">{de ? "E-Mail-Adresse für die Bestätigung" : "Email for the confirmation"}</span>
              <input className="field" name="email" autoComplete="email" type="email" defaultValue={prefill?.email}
                maxLength={254} required={!otherContract && !details?.contractRef} />
            </label>}
            {!withdraw && !extraordinary && !requestedDate && <p className="text-sm">
              {de ? "Ordentliche Kündigung zum frühestmöglichen Termin" : "Ordinary cancellation at the earliest applicable date"}
              {details?.expectedEnd && <strong className="block">{de ? "Vertragsende" : "Membership ends"} · {details.expectedEnd}</strong>}
            </p>}
          </div>
          <div className="flex flex-wrap items-center gap-x-4 pt-1">
            <button type="button" className="v6-link action-text min-h-11 text-sm" disabled={busy} onClick={() => setOtherContract(!otherContract)}>
              {otherContract ? (de ? "SimbaCasa-Mitgliedschaft verwenden" : "Use SimbaCasa Membership")
                : (de ? "Anderen Vertrag angeben" : "Use other contract details")}
            </button>
            {!withdraw && <CancellationOptions de={de} extraordinary={extraordinary} setExtraordinary={setExtraordinary} onDateChange={setRequestedDate} />}
            {withdraw && <Link className="v6-link inline-flex min-h-11 items-center text-sm" href={de ? "/withdrawal-information?lang=de#deutsch" : "/withdrawal-information?lang=en"}
              target="_blank" aria-label={de ? "Widerrufsbelehrung (öffnet in einem neuen Tab)" : "Withdrawal information (opens in a new tab)"}>
              {de ? "Widerrufsbelehrung" : "Withdrawal information"}
            </Link>}
          </div>
          {error && <div className="mt-2"><RetroError>{error === "missing"
            ? de ? "Gib eine E-Mail-Adresse oder Angaben zu deinem Vertrag ein." : "Enter an email address or information that helps us identify your contract."
            : error === "changed" ? (de ? "Deine Vertragsdaten haben sich geändert. Öffne das Formular erneut." : "Your contract details changed. Reopen this form to review them.")
            : de ? "Die Erklärung konnte nicht gesendet werden. Bitte versuche es erneut." : "Your declaration couldn’t be sent. Please try again."}</RetroError></div>}
        </form>}
      </div>
  );
  if (inline) return <div className="space-y-3 text-left">{content}{actions}</div>;
  return <RetroDialog title={title} onClose={dismiss} busy={busy} framed writing page compactFrame centerCompact compactTitleBar compactFooter seafoam lockScroll
    bodyClassName="px-4 py-3 sm:px-5"
    closeLabel={de ? "Dialog schließen" : "Close dialog"} footer={actions}
    titleAction={!receipt && <LegalLanguageSelector locale={locale} disabled={busy} onChange={onLanguageChange} titleBar />}>{content}</RetroDialog>;
}

function DeclarationGreeting({ headline, message }: { headline: string; message: string }) {
  return <>
    {/* Only after sending. The form itself stays free of pictures: § 312k BGB, BGH I ZR 200/25. */}
    <PixelScene draw={drawGoodbyeScene} until={GOODBYE_SCENE_DURATION} height={GOODBYE_SCENE_HEIGHT}
      minWidth={GOODBYE_SCENE_MIN_WIDTH} className="mb-4 [@media(max-height:600px)]:hidden" />
    <h2 data-membership-heading tabIndex={-1} className="v6-h2 text-petrol outline-none">{headline}</h2>
    <p className="mt-1 text-sm text-ink-muted">{message}</p>
  </>;
}

function CancellationOptions({ de, extraordinary, setExtraordinary, onDateChange }: {
  de: boolean; extraordinary: boolean; setExtraordinary: (value: boolean) => void; onDateChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const optionsId = useId();
  return <>
    <button type="button" className="v6-link action-text min-h-11 text-sm" aria-controls={optionsId} aria-expanded={open}
      onClick={() => { if (open) { setExtraordinary(false); onDateChange(""); } setOpen(!open); }}>
      {de ? "Weitere Kündigungsoptionen" : "More cancellation options"}
    </button>
    <div id={optionsId} className="w-full space-y-2" hidden={!open}>{open && <>
      <label className="block"><span className="label">{de ? "Art der Kündigung" : "Cancellation type"}</span>
        <select className="field" value={extraordinary ? "extraordinary" : "ordinary"} onChange={event => setExtraordinary(event.target.value === "extraordinary")}>
          <option value="ordinary">{de ? "Ordentliche Kündigung" : "Ordinary cancellation"}</option>
          <option value="extraordinary">{de ? "Außerordentliche Kündigung" : "Extraordinary cancellation"}</option>
        </select>
      </label>
      <label className="block"><span className="label">{de ? "Gewünschtes Vertragsende (optional)" : "Requested termination date (optional)"}</span>
        <input className="field" name="desiredDate" type="date" onChange={event => onDateChange(event.target.value)} />
      </label>
      {extraordinary && <label className="block"><span className="label">{de ? "Kündigungsgrund" : "Reason for cancellation"}</span>
        <textarea className="field" name="reason" maxLength={1500} required />
      </label>}
    </>}</div>
  </>;
}
