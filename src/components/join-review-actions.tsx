"use client";

import { useRouter } from "next/navigation";
import { useId, useState, type FormEvent } from "react";
import { HqActions } from "./admin-actions";
import { FieldWarning } from "./v6/field-warning";

export function UnavailableApplicationApproval({ reason }: { reason: string }) {
  const hint = useId();
  return <div className="space-y-1">
    <button type="button" className="btn btn-secondary" disabled aria-describedby={hint}>Approve application</button>
    <p id={hint} className="text-sm text-ink-muted">{reason}</p>
  </div>;
}

export function JoinReviewActions({ userId, approvalBlocker, manualApproval, canRequestInfo }: {
  userId: string; approvalBlocker: string | null; manualApproval: boolean; canRequestInfo: boolean;
}) {
  const confirmApproval = !manualApproval && !approvalBlocker;
  return <>
    {(confirmApproval || canRequestInfo) && <HqActions target={{ userId }} choices={[
      ...(confirmApproval ? [{ action: "approve", label: "Approve application", primary: true }] : []),
      ...(canRequestInfo ? [{ action: "request-application-info", label: "Request additional information" }] : []),
    ]} />}
    {!manualApproval && approvalBlocker && <UnavailableApplicationApproval reason={approvalBlocker} />}
    <details>
      <summary className="w-fit cursor-pointer text-sm font-medium">More review actions</summary>
      <div className="mt-2">
        <HqActions target={{ userId }} choices={[{ action: "reject", label: "Decline application", danger: true }]} />
      </div>
    </details>
  </>;
}

export function IdReviewActions({ userId, isApplication, canApprove }: { userId: string; isApplication: boolean; canApprove: boolean }) {
  return <HqActions target={{ userId }} choices={[
    ...(canApprove ? [{ action: isApplication ? "approve-and-welcome" : "verify-id", label: isApplication ? "Approve application" : "Approve identity check", primary: true }] : []),
    { action: "reject-id", label: "Request replacement photos", danger: true },
  ]} />;
}

/** For an ID checked by hand. The server turns the answer into a protected code and forgets it. */
export function IdIdentityForm({ userId, saved }: { userId: string; saved: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const identity = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError("");
    try {
      const result = await fetch("/api/admin", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "save-id-name", userId, identity }),
      });
      if (!result.ok) throw new Error((await result.json().catch(() => null))?.error);
      router.refresh();
    } catch (issue) {
      setError(issue instanceof Error && issue.message ? issue.message : "Couldn’t save the name and birth date.");
    } finally {
      setBusy(false);
    }
  }

  const form = <form className="space-y-3" onSubmit={submit} autoComplete="off">
    <p className="text-sm">Type them exactly as on the ID. We only keep a protected code, to recognise members we removed.</p>
    <div className="grid gap-3 sm:grid-cols-3">
      <label className="block"><span className="label">First names</span><input className="field" name="firstName" maxLength={200} /></label>
      <label className="block"><span className="label">Last name</span><input className="field" name="lastName" maxLength={200} /></label>
      <label className="block"><span className="label">Birth date</span><input className="field" name="birthDate" type="date" required /></label>
    </div>
    {error && <FieldWarning>{error}</FieldWarning>}
    <button className="btn btn-secondary" disabled={busy}>{busy ? "Saving…" : "Save and compare"}</button>
  </form>;
  return saved ? <details className="text-sm">
    <summary className="w-fit cursor-pointer">Name and birth date compared. Correct them</summary>
    <div className="mt-2">{form}</div>
  </details> : <section className="space-y-2">
    <h4 className="font-medium">Name and birth date on the ID</h4>
    {form}
  </section>;
}

export function HqIdPhotos({ documentUrl, selfieUrl }: { documentUrl: string; selfieUrl: string }) {
  const [open, setOpen] = useState(false);
  return <div className="mt-3 space-y-3">
    <button type="button" className="btn btn-secondary" aria-expanded={open} onClick={() => setOpen(!open)}>
      {open ? "Close identity photographs" : "Open ID and selfie for review"}
    </button>
    {open && <div className="grid gap-3 sm:grid-cols-2">
      {[{ url: documentUrl, label: "ID photograph" }, { url: selfieUrl, label: "Selfie" }].map(({ url, label }) => (
        <a key={url} href={url} target="_blank" rel="noopener noreferrer" className="v6-link">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt={label} referrerPolicy="no-referrer" className="h-52 w-full border border-petrol object-contain" />
          Open {label} at full size
        </a>
      ))}
    </div>}
  </div>;
}
