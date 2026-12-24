"use client";

import { useId, useState } from "react";
import { HqActions } from "./admin-actions";

export function UnavailableApplicationApproval({ reason }: { reason: string }) {
  const hint = useId();
  return <div className="space-y-1">
    <button type="button" className="btn btn-secondary" disabled aria-describedby={hint}>Approve application</button>
    <p id={hint} className="text-sm text-ink-muted">{reason}</p>
  </div>;
}

export function JoinReviewActions({ userId, approvalBlocker, manualApproval }: {
  userId: string; approvalBlocker: string | null; manualApproval: boolean;
}) {
  return <>
    <HqActions target={{ userId }} choices={[
      { action: "reject", label: "Decline application", danger: true },
      ...(!manualApproval && !approvalBlocker ? [{ action: "approve" as const, label: "Approve application" }] : []),
    ]} />
    {!manualApproval && approvalBlocker && <UnavailableApplicationApproval reason={approvalBlocker} />}
  </>;
}

export function IdReviewActions({ userId, isApplication }: { userId: string; isApplication: boolean }) {
  return <HqActions target={{ userId }} choices={[
    { action: "reject-id", label: "Request replacement photos", danger: true },
    { action: isApplication ? "approve-and-welcome" : "verify-id", label: isApplication ? "Approve application" : "Approve identity check" },
  ]} />;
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
