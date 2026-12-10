"use client";
import { useState } from "react";
import type { MembershipLocale } from "@/lib/membership-contract";
import { RetroError } from "./v6/retro-error";

export function MembershipDeclarationForm({ locale, withdraw }: { locale: MembershipLocale; withdraw: boolean }) {
  const de = locale === "de";
  const [extraordinary, setExtraordinary] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [receipt, setReceipt] = useState("");
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError(false);
    try {
      const result = await fetch("/api/membership/declarations", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...fields, locale, kind: withdraw ? "withdraw" : extraordinary ? "extraordinary" : "cancel" }),
      });
      const data = await result.json();
      if (!result.ok || !data.receipt) throw new Error();
      setReceipt(data.receipt);
    } catch { setError(true); }
    finally { setBusy(false); }
  }
  if (receipt) return (
    <section className="mt-6">
      <h2 className="v6-h2">{de ? "Erklärung eingegangen" : "Declaration received"}</h2>
      <p className="mt-3 whitespace-pre-wrap break-words">{receipt}</p>
      <a className="btn btn-secondary mt-4" download="simbacasa.txt" href={`data:text/plain;charset=utf-8,${encodeURIComponent(receipt)}`}>
        {de ? "Erklärung speichern" : "Save your declaration"}
      </a>
    </section>
  );
  return (
    <form className="mt-6 space-y-4" onSubmit={submit}>
      {!withdraw && <label className="block"><span className="label">{de ? "Art der Kündigung" : "Cancellation type"}</span>
        <select className="field" onChange={(e) => setExtraordinary(e.target.value === "extraordinary")}>
          <option value="ordinary">{de ? "Ordentliche Kündigung" : "Ordinary cancellation"}</option>
          <option value="extraordinary">{de ? "Außerordentliche Kündigung" : "Extraordinary cancellation"}</option>
        </select>
      </label>}
      <label className="block"><span className="label">{de ? "Dein Name" : "Your name"}</span><input className="field" name="name" autoComplete="name" required maxLength={150} /></label>
      <label className="block"><span className="label">{de ? "Vertrags- oder Belegnummer" : "Contract or receipt reference"}</span><input className="field" name="contractRef" required maxLength={150} /></label>
      <label className="block"><span className="label">{de ? "E-Mail-Adresse für die Bestätigung" : "Email for the confirmation"}</span><input className="field" name="email" autoComplete="email" type="email" required maxLength={254} /></label>
      {!withdraw && <label className="block"><span className="label">{de ? "Gewünschtes Vertragsende (optional)" : "Requested termination date (optional)"}</span><input className="field" name="desiredDate" type="date" /></label>}
      {extraordinary && <label className="block"><span className="label">{de ? "Kündigungsgrund" : "Reason for cancellation"}</span><textarea className="field" name="reason" maxLength={1500} required /></label>}
      {error && <RetroError>{de ? "Die Erklärung konnte nicht gesendet werden." : "Your declaration couldn’t be sent."}</RetroError>}
      <button className="btn btn-primary" type="submit" disabled={busy}>
        {withdraw ? (de ? "Widerruf bestätigen" : "Confirm withdrawal") : (de ? "Jetzt kündigen" : "Confirm cancellation")}
      </button>
    </form>
  );
}
