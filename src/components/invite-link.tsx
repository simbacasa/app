"use client";

import { useEffect, useRef, useState } from "react";
import { HouseRulesDialog } from "./house-rules-dialog";
import { RetroDialog } from "./v6/retro-dialog";
import { RetroError } from "./v6/retro-error";

type Invitation = { url: string | null; history: { date: string; status: string }[] };

const icons = {
  copy: "M5 1h9v10h-2V3H5zm-3 3h8v11H2zm2 2v7h4V6z",
  share: "M9 1h2v2h2v2h2v2h-2v2h-2v2H9V7H6v1H4v2H2v3H1V9h1V7h2V5h2V4h3z",
  telegram: "M14 1h1v4h-1v5h-1v5h-2v-1h-1v-1H8v2H6V9H4V8H1V6h2V5h3V4h3V3h3V2h2zM5 7h2v1h1v1h2v1h1V8h1V5h1V3h-1v1h-2v1H8v1H5z",
};

function InviteIcon({ kind }: { kind: keyof typeof icons }) {
  return <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="currentColor" shapeRendering="crispEdges"><path fillRule="evenodd" d={icons[kind]} /></svg>;
}

export function InvitePanel({ standalone = false }: { standalone?: boolean }) {
  const Heading = standalone ? "h1" : "h3";
  const [invitation, setInvitation] = useState<Invitation | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [rulesOpen, setRulesOpen] = useState(false);
  const rulesTrigger = useRef<HTMLButtonElement>(null);
  const url = invitation?.url;

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/invitations", { signal: controller.signal, cache: "no-store" }).then(async response => {
      if (!response.ok) throw new Error();
      setInvitation(await response.json());
    }).catch(() => {
      if (!controller.signal.aborted) setError("Couldn’t load your invitation link. Close this window and try again.");
    });
    return () => controller.abort();
  }, []);

  async function regenerate() {
    setBusy(true);
    setError("");
    setStatus("");
    try {
      const response = await fetch("/api/invitations", { method: "POST" });
      if (!response.ok) throw new Error();
      const next: Invitation = await response.json();
      setInvitation(next);
      setStatus(next.url ? "Your new invitation link is ready." : "");
      setConfirming(false);
    } catch {
      setError("Couldn’t replace your invitation link. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function share(url: string, native = false) {
    setError("");
    setStatus("");
    try {
      if (native && navigator.share) {
        await navigator.share({ title: "Join SimbaCasa", url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setStatus(native ? "Link copied. Paste it into a message to share." : "Link copied.");
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError")) setError("Couldn’t share the link. You can select and copy it above.");
    }
  }

  return (
    <div className="space-y-3">
      <Heading className="v6-h1 text-balance text-petrol">Good things are worth sharing.</Heading>
      <p className="text-sm leading-relaxed text-ink-muted">Know someone who would feel at home here? Invite them to become part of SimbaCasa.</p>
      <p className="text-sm leading-relaxed text-ink-muted">Your personal invitation link can be shared with as many friends as you like.</p>
      {url && (
        <div>
          <p aria-label="Invitation link" className="field break-all select-all text-sm">{url}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary gap-2" onClick={() => share(url)}><InviteIcon kind="copy" /> Copy link</button>
            <button type="button" className="btn btn-secondary gap-2" onClick={() => share(url, true)}><InviteIcon kind="share" /> Share</button>
            <a className="btn btn-secondary gap-2" target="_blank" rel="noopener noreferrer"
               href={`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent("Join me on SimbaCasa")}`}><InviteIcon kind="telegram" /> Telegram</a>
          </div>
        </div>
      )}
      {!invitation && !error && <p role="status" className="text-sm text-ink-muted">Loading invitation link…</p>}
      {invitation && !url && <p className="text-sm text-ink-muted">Your invitation link is disabled.</p>}
      {status && <p role="status" className="text-sm text-petrol">{status}</p>}
      {error && <RetroError>{error}</RetroError>}
      <details className="text-sm">
        <summary className="min-h-11 cursor-pointer py-3 font-retro text-xl text-petrol">Invitation history</summary>
        {invitation?.history.length ? (
          <ul className="space-y-1">
            {invitation.history.map(({ date, status }, index) => (
              <li key={index} className="flex flex-wrap gap-x-3 border-t border-line py-1">
                {status} <time className="text-ink-muted" dateTime={date}>{new Date(date).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Berlin" })}</time>
              </li>
            ))}
          </ul>
        ) : invitation && <p className="text-ink-muted">No one has registered through your link yet.</p>}
        {url && (confirming ? (
          <div className="mt-2">
            <p className="text-ink-muted">Replacing your link will make the old one stop working.</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => setConfirming(false)}>Cancel</button>
              <button type="button" className="btn btn-primary" disabled={busy} onClick={regenerate}>Replace link</button>
            </div>
          </div>
        ) : <button type="button" className="v6-link min-h-11" onClick={() => setConfirming(true)}>Regenerate link</button>)}
      </details>
      <p className="text-sm text-ink-muted">Invite people you know and trust.</p>
      <button type="button" ref={rulesTrigger} aria-haspopup="dialog" className="v6-link min-h-11 font-retro text-lg text-petrol"
              onClick={() => setRulesOpen(true)}>Our House Rules</button>
      {rulesOpen && <HouseRulesDialog onClose={() => {
        setRulesOpen(false);
        requestAnimationFrame(() => rulesTrigger.current?.focus({ preventScroll: true }));
      }} />}
    </div>
  );
}

export function InviteDialog({ onClose }: { onClose: () => void }) {
  return <RetroDialog title="Invite a friend" lockScroll onClose={onClose}><InvitePanel /></RetroDialog>;
}

export function InviteTrigger({ className, children }: { className?: string; children?: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button type="button" ref={trigger} className={className} aria-haspopup="dialog" onClick={() => setOpen(true)}>{children ?? "Invite a friend"}</button>
      {open && <InviteDialog onClose={() => {
        setOpen(false);
        requestAnimationFrame(() => trigger.current?.focus({ preventScroll: true }));
      }} />}
    </>
  );
}
