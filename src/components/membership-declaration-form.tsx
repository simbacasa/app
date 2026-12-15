"use client";
import { useId, useState } from "react";
import type { MembershipLocale } from "@/lib/membership-contract";
import { RetroError } from "./v6/retro-error";
import { RetroDialog } from "./v6/retro-dialog";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Mascot } from "./brand/mascot";

export type DeclarationPrefill = { name?: string; email?: string; contractRef?: string; contractLabel?: string; price?: string; expectedEnd?: string; recordedPayment?: string; paymentOutstanding?: boolean };

export function MembershipDeclarationForm({ locale, withdraw, prefill, onDismiss, onLanguageChange, inline = false }: {
  locale: MembershipLocale; withdraw: boolean; prefill?: DeclarationPrefill;
  onDismiss?: (received: boolean) => void; onLanguageChange?: (locale: MembershipLocale) => void; inline?: boolean;
}) {
  const router = useRouter();
  const id = useId();
  const back = `${prefill?.name ? "/profile/membership" : "/membership"}${locale === "de" ? "?lang=de" : ""}`;
  const de = locale === "de";
  const [extraordinary, setExtraordinary] = useState(false);
  const [otherContract, setOtherContract] = useState(false);
  const details = otherContract ? undefined : prefill;
  const identified = Boolean(details?.contractRef);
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
        body: JSON.stringify({ ...fields, name: fields.name || prefill?.name, email: fields.email || prefill?.email, locale, useAccountDetails: Boolean(details), expectedContractRef: details?.contractRef, kind: withdraw ? "withdraw" : extraordinary ? "extraordinary" : "cancel" }),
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
  const title = withdraw ? (de ? "Vertrag widerrufen" : "Withdraw from contract")
    : (de ? "Verträge hier kündigen" : "Cancel membership");
  const dismiss = () => onDismiss ? onDismiss(Boolean(receipt)) : router.replace(back);
  const languagePath = `/membership/${withdraw ? "withdraw" : "cancel"}${de ? "" : "?lang=de"}`;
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
        {!receipt && onLanguageChange && <button type="button" className="v6-link mb-1 inline-flex min-h-11 items-center text-sm" disabled={busy} lang={de ? "en" : "de"} onClick={() => onLanguageChange(de ? "en" : "de")}>
          {de ? "Read in English" : "Auf Deutsch lesen"}
        </button>}
        {!inline && !onDismiss && !receipt && <Link className="v6-link mb-1 inline-flex min-h-11 items-center text-sm" href={languagePath} lang={de ? "en" : "de"}>
          {de ? "Read in English" : "Auf Deutsch lesen"}
        </Link>}
        {receipt ? <section role="status">
          <DeclarationGreeting headline={withdraw ? (de ? "Widerruf eingegangen" : "Withdrawal received") : (processed ? (de ? "Kündigung bestätigt" : "Cancellation processed") : (de ? "Kündigung eingegangen" : "Cancellation received"))}
            message={de ? "Danke für deine Zeit bei SimbaCasa." : "Thank you for being part of SimbaCasa."} />
          <p className="mt-2 text-sm text-ink-muted">{hasConfirmedEmail
            ? de ? "Die Eingangsbestätigung wurde per E-Mail versendet." : "We sent confirmation of receipt by email."
            : de ? "Du kannst die Eingangsbestätigung jetzt speichern." : "You can save your confirmation of receipt now."}</p>
          <p className="mt-3 whitespace-pre-wrap break-words">{receipt}</p>
          <a className="btn btn-secondary mt-4" download="simbacasa.txt" href={`data:text/plain;charset=utf-8,${encodeURIComponent(receipt)}`}>
            {de ? "Erklärung speichern" : "Save your declaration"}
          </a>
        </section> : <form id={id} className="space-y-3" onSubmit={submit}>
          <DeclarationGreeting headline={de ? "Bei uns hast du immer ein Zuhause." : "You'll always have a home here."}
            message={withdraw ? (de ? "Danke, dass du SimbaCasa ausprobiert hast." : "Thank you for giving SimbaCasa a try.")
              : (de ? "Danke, dass du unser kleines Rudel unterstützt hast." : "Thank you for supporting our little pride.")} />
          {identified && details ? <MemberDeclarationFields details={details} withdraw={withdraw} de={de}
            extraordinary={extraordinary} setExtraordinary={setExtraordinary} />
            : <PublicDeclarationFields prefill={details} withdraw={withdraw} de={de}
                extraordinary={extraordinary} setExtraordinary={setExtraordinary} />}
          {prefill?.contractRef && <button type="button" className="v6-link block min-h-11 text-sm" disabled={busy} onClick={() => { setOtherContract(!otherContract); setExtraordinary(false); }}>
            {otherContract ? (de ? "Diesen Mitgliedsvertrag verwenden" : "Use this membership contract")
              : (de ? "Anderen Vertrag angeben" : "Use other contract details")}
          </button>}
          {withdraw && <Link className="v6-link inline-flex min-h-11 items-center text-sm" href={de ? "/withdrawal-information#deutsch" : "/withdrawal-information"} target="_blank">
            {de ? "Widerrufsbelehrung (öffnet in einem neuen Tab)" : "Withdrawal information (opens in a new tab)"}
          </Link>}
          {error && <RetroError>{error === "missing"
            ? de ? "Gib eine E-Mail-Adresse oder Angaben zu deinem Vertrag ein." : "Enter an email address or information that helps us identify your contract."
            : error === "changed" ? (de ? "Deine Vertragsdaten haben sich geändert. Öffne das Formular erneut." : "Your contract details changed. Reopen this form to review them.")
            : de ? "Die Erklärung konnte nicht gesendet werden. Bitte versuche es erneut." : "Your declaration couldn’t be sent. Please try again."}</RetroError>}
        </form>}
      </div>
  );
  if (inline) return <div className="space-y-4 text-left">{content}{actions}</div>;
  return <RetroDialog title={title} onClose={dismiss} busy={busy} framed compactFrame seafoam lockScroll
    closeLabel={de ? "Dialog schließen" : "Close dialog"} footer={actions}>{content}</RetroDialog>;
}

function DeclarationGreeting({ headline, message }: { headline: string; message: string }) {
  return <div className="flex items-center gap-3">
    <Mascot pose="tail" className="membership-goodbye-lion shrink-0" />
    <div>
      <h2 data-membership-heading tabIndex={-1} className="v6-h2 text-petrol">{headline}</h2>
      <p className="mt-1 text-sm text-ink-muted">{message}</p>
    </div>
  </div>;
}

type DeclarationFields = {
  de: boolean; withdraw: boolean; extraordinary: boolean;
  setExtraordinary: (value: boolean) => void;
};

function CancellationOptions({ de, extraordinary, setExtraordinary }: Omit<DeclarationFields, "withdraw">) {
  return <div className="space-y-3">
    <label className="block"><span className="label">{de ? "Art der Kündigung" : "Cancellation type"}</span>
      <select className="field" value={extraordinary ? "extraordinary" : "ordinary"} onChange={event => setExtraordinary(event.target.value === "extraordinary")}>
        <option value="ordinary">{de ? "Ordentliche Kündigung" : "Ordinary cancellation"}</option>
        <option value="extraordinary">{de ? "Außerordentliche Kündigung" : "Extraordinary cancellation"}</option>
      </select>
    </label>
    <label className="block"><span className="label">{de ? "Gewünschtes Vertragsende (optional)" : "Requested termination date (optional)"}</span>
      <input className="field" name="desiredDate" type="date" />
    </label>
    {extraordinary && <label className="block"><span className="label">{de ? "Kündigungsgrund" : "Reason for cancellation"}</span>
      <textarea className="field" name="reason" maxLength={1500} required />
    </label>}
  </div>;
}

function ConfirmationEmail({ de, email }: { de: boolean; email?: string }) {
  const [editing, setEditing] = useState(false);
  return email && !editing ? <div className="flex flex-wrap items-baseline gap-x-3 text-sm text-ink-muted">
    <p className="break-all">{de ? "Bestätigung an" : "Confirmation to"} {email}</p>
    <button className="v6-link min-h-11" type="button" onClick={() => setEditing(true)}>{de ? "E-Mail ändern" : "Change email"}</button>
  </div> : <label className="block"><span className="label">{de ? "E-Mail-Adresse für die Bestätigung" : "Email for the confirmation"}</span>
    <input className="field" name="email" autoComplete="email" type="email" defaultValue={email} maxLength={254} required={Boolean(email)} />
  </label>;
}

function WithdrawalSummary({ de, identified }: { de: boolean; identified?: boolean }) {
  return <p className="text-sm text-ink-muted">{identified
    ? de ? "Wir erfassen deinen Widerruf bei Eingang und bearbeiten eine gegebenenfalls fällige Erstattung nach den gesetzlichen Vorgaben."
      : "We’ll record your withdrawal when you submit it and process any refund due under statutory rules."
    : de ? "Die reguläre Widerrufsfrist beträgt 14 Tage ab Vertragsschluss. Du kannst deinen Widerruf auch einreichen, wenn du dir bei der Frist unsicher bist."
      : "The standard withdrawal period is 14 days from entering the contract. You can still submit a declaration if you’re unsure about the deadline."}</p>;
}

function MemberDeclarationFields({ details, de, withdraw, ...options }: DeclarationFields & { details: DeclarationPrefill }) {
  const [optionsOpen, setOptionsOpen] = useState(false);
  const optionsId = useId();
  return <>
    <div className="border border-line bg-paper p-3">
      <p className="font-semibold">{details.contractLabel}{details.price ? ` · ${details.price}` : ""}</p>
      {!withdraw && !options.extraordinary && details.expectedEnd && <p className="mt-1 text-sm">
        {de ? "Voraussichtliches Vertragsende" : "Expected end date"} · {details.expectedEnd}
      </p>}
      {!withdraw && details.paymentOutstanding && <p className="mt-1 text-sm">
        {de ? "Für diese Mitgliedschaft ist eine Zahlung offen." : "A payment is outstanding on this membership."}
      </p>}
      {withdraw && details.recordedPayment && <p className="mt-1 text-sm">
        {de ? "Erfasste Zahlung" : "Recorded payment"} · {details.recordedPayment}
      </p>}
    </div>
    {withdraw ? <WithdrawalSummary de={de} identified /> : <p className="text-sm text-ink-muted">{de
      ? "Du kündigst die zahlende Mitgliedschaft. Dein Community-Konto bleibt bestehen."
      : "Your paid membership will end, but your SimbaCasa community account stays open."}</p>}
    <ConfirmationEmail de={de} email={details.email} />
    {!withdraw && <>
      <button type="button" className="v6-link block min-h-11 text-sm" aria-controls={optionsId} aria-expanded={optionsOpen}
        onClick={() => { if (optionsOpen) options.setExtraordinary(false); setOptionsOpen(!optionsOpen); }}>
        {de ? "Weitere Kündigungsoptionen" : "More cancellation options"}
      </button>
      <div id={optionsId} hidden={!optionsOpen}>{optionsOpen && <CancellationOptions de={de} {...options} />}</div>
    </>}
  </>;
}

function PublicDeclarationFields({ prefill, de, withdraw, ...options }: DeclarationFields & { prefill?: DeclarationPrefill }) {
  return <>
    {withdraw && <WithdrawalSummary de={de} />}
    {prefill?.name ? <p className="text-sm text-ink-muted">{prefill.name}</p>
      : <label className="block"><span className="label">{de ? "Dein Name" : "Your name"}</span>
        <input className="field" name="name" autoComplete="name" required maxLength={150} />
      </label>}
    <label className="block"><span className="label">{de ? "Angaben zum Vertrag" : "Details to identify your contract"}</span>
      <input className="field" name="contractDetails" maxLength={150} placeholder={de ? "Zum Beispiel Belegnummer oder Zahlungsdatum und Betrag" : "For example, receipt number or payment date and amount"} />
    </label>
    <ConfirmationEmail de={de} email={prefill?.email} />
    {!withdraw && <CancellationOptions de={de} {...options} />}
  </>;
}
