"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { RetroError } from "./v6/retro-error";

type InvitationRequest = { id: string; firstName: string; email: string; note: string; title: string; href: string | null; status: string };

export function SharedInvitationInbox() {
  const [requests, setRequests] = useState<InvitationRequest[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/shared-invitations", { cache: "no-store", signal: controller.signal }).then(async response => {
      if (!response.ok) throw new Error();
      const data = await response.json();
      setRequests(data.requests);
    }).catch(() => { if (!controller.signal.aborted) setError("Couldn’t load your invitation requests."); });
    return () => controller.abort();
  }, []);

  async function answer(id: string, action: "send" | "decline") {
    setBusy(id);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/shared-invitations", {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, action }),
      });
      if (!response.ok) throw new Error((await response.json()).error);
      setRequests(previous => previous?.filter(item => item.id !== id) ?? []);
      setNotice(action === "send" ? "Invitation sent." : "Request declined.");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Couldn’t update your request.");
    } finally { setBusy(null); }
  }

  return <details className="text-sm" open={Boolean(requests?.length || notice) || undefined}>
    <summary className="min-h-11 cursor-pointer py-3 font-retro text-xl text-petrol">Invitation requests{requests?.length ? ` (${requests.length})` : ""}</summary>
    {error && <RetroError>{error}</RetroError>}
    {notice && <p role="status" className="text-petrol">{notice}</p>}
    {requests === null && !error && <p role="status">Loading invitation requests…</p>}
    {requests?.length === 0 && <p className="text-ink-muted">No invitation requests yet.</p>}
    <ul className="space-y-3">
      {requests?.map(item => <li key={item.id} className="space-y-2 border-t border-line pt-3 [overflow-wrap:anywhere]">
        <p><strong>{item.firstName}</strong> · {item.email}</p>
        <p className="whitespace-pre-wrap">{item.note}</p>
        <p>{item.href ? <Link className="v6-link" href={item.href}>{item.title}</Link> : item.title}</p>
        <div className="flex flex-wrap gap-2">
          {item.href && <button className="btn btn-primary" type="button" disabled={busy !== null} onClick={() => void answer(item.id, "send")}>
            {item.status === "sending" ? "Retry invitation" : "Send invitation"}
          </button>}
          {item.status === "pending" && <button className="btn btn-secondary" type="button" disabled={busy !== null} onClick={() => void answer(item.id, "decline")}>Decline</button>}
        </div>
      </li>)}
    </ul>
  </details>;
}
