"use client";

import Link from "next/link";
import { useState } from "react";
import type { InvitationRequest } from "@/lib/shared-invitation-requests";
import { AskedScene } from "./asked-scene";
import { Avatar } from "./avatar";
import { RetroError } from "./v6/retro-error";
import { TelegramIcon } from "./v6/telegram-icon";

/** Who asked, what they wrote and the answer. Used in the list and on the request's own page. */
export function InvitationRequestCard({ request, ownPage = false }: { request: InvitationRequest; ownPage?: boolean }) {
  const [status, setStatus] = useState(request.status);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { id, firstName, email, handle, image, note, title, href } = request;

  async function answer(action: "send" | "decline") {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/shared-invitations", {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, action }),
      });
      if (!response.ok) throw new Error((await response.json()).error);
      setStatus(action === "send" ? "sent" : "declined");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Couldn’t save your answer. Please try again.");
    } finally { setBusy(false); }
  }

  return <div className="space-y-3 [overflow-wrap:anywhere]">
    {ownPage && <>
      <AskedScene invited={status === "sent"} />
      <h1 className="v6-h1 pb-1 text-balance text-petrol">{firstName} would like to join.</h1>
    </>}
    <div className="flex items-center gap-3">
      <Avatar name={firstName} image={image} size={56} />
      <div className="min-w-0">
        <p className="font-medium">{firstName}</p>
        <p className="text-sm text-ink-muted">{email ?? handle ?? "Asked with Telegram"}</p>
      </div>
    </div>
    {note && <p className="whitespace-pre-wrap">{note}</p>}
    <p className="text-sm text-ink-muted">Saw your post {href ? <Link className="v6-link" href={href}>{title}</Link> : title}</p>
    {error && <RetroError>{error}</RetroError>}
    {status === "sent" ? <p role="status" className="text-petrol">You invited {firstName}. {email ? "Your invitation is in their inbox." : "They can apply to join now."}</p>
      : status === "declined" ? <p role="status" className="text-petrol">You declined. We don’t tell {firstName}.</p>
        : <><div className="flex flex-wrap gap-2">
          {href && <button className="btn btn-primary" type="button" disabled={busy} onClick={() => void answer("send")}>{status === "sending" ? "Try again" : "Invite"}</button>}
          {handle && <a className="btn btn-secondary gap-2" href={`https://t.me/${handle.slice(1)}`} target="_blank" rel="noopener noreferrer"><TelegramIcon /> Write on Telegram</a>}
          {email && <a className="btn btn-secondary" href={`mailto:${email}`}>Write an email</a>}
          {status === "pending" && <button className="btn btn-secondary" type="button" disabled={busy} onClick={() => void answer("decline")}>Decline</button>}
        </div>
        <p className="text-sm">Not a member yet, so we haven’t checked their ID.</p>
        {ownPage && <p className="text-sm text-ink-muted">If you invite them, they can apply to join. Our team still checks every application.</p>}</>}
  </div>;
}
