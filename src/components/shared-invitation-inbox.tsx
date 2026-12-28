"use client";

import { useEffect, useState } from "react";
import type { InvitationRequest } from "@/lib/shared-invitation-requests";
import { InvitationRequestCard } from "./invitation-request-card";
import { RetroError } from "./v6/retro-error";

export function SharedInvitationInbox() {
  const [requests, setRequests] = useState<InvitationRequest[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/shared-invitations", { cache: "no-store", signal: controller.signal }).then(async response => {
      if (!response.ok) throw new Error();
      const data = await response.json();
      setRequests(data.requests);
    }).catch(() => { if (!controller.signal.aborted) setError("Couldn’t load your invitation requests."); });
    return () => controller.abort();
  }, []);

  return <details className="text-sm" open={Boolean(requests?.length) || undefined}>
    <summary className="min-h-11 cursor-pointer py-3 font-retro text-xl text-petrol">Invitation requests{requests?.length ? ` (${requests.length})` : ""}</summary>
    {error && <RetroError>{error}</RetroError>}
    {requests === null && !error && <p role="status">Loading invitation requests…</p>}
    {requests?.length === 0 && <p className="text-ink-muted">No invitation requests yet.</p>}
    <ul className="space-y-4">
      {requests?.map(item => <li key={item.id} className="border-t border-line pt-4"><InvitationRequestCard request={item} /></li>)}
    </ul>
  </details>;
}
