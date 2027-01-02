"use client";

import { Notification } from "@/components/v6/notification";
import Link from "next/link";
import { Avatar } from "./avatar";
import { useEffect, useRef, useState } from "react";
import { HouseRulesDialog } from "./house-rules-dialog";
import { PixelScene } from "@/components/pixel-scene";
import { drawInviteScene, INVITE_SCENE_HEIGHT, INVITE_SCENE_MIN_WIDTH, INVITE_SCENE_SHARED, INVITE_SCENE_WAITING } from "@/lib/invite-scene";
import { RetroDialog } from "./v6/retro-dialog";
import { SharedInvitationInbox } from "./shared-invitation-inbox";
import { RetroError } from "./v6/retro-error";

type Invitation = { url: string | null; history: { id: string; name: string | null; image: string | null; joinedAt: string }[] };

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
  const [shared, setShared] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const rulesTrigger = useRef<HTMLButtonElement>(null);
  const url = invitation?.url;
  const count = invitation?.history.length ?? 0;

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
        setShared(true);
        return;
      }
      await navigator.clipboard.writeText(url);
      setShared(true);
      setStatus(native ? "Link copied. Paste it into a message to share." : "Link copied.");
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError")) setError("Couldn’t share the link. You can select and copy it above.");
    }
  }

  return (
    <div className="space-y-3">
      {/* On very low screens the link matters more than the picture. */}
      <PixelScene draw={drawInviteScene} until={shared ? INVITE_SCENE_SHARED : INVITE_SCENE_WAITING}
        height={INVITE_SCENE_HEIGHT} minWidth={INVITE_SCENE_MIN_WIDTH}
        className="-mt-1 [@media(max-height:600px)]:hidden" />
      <Heading className="v6-h1 text-balance text-petrol">Good things are&nbsp;worth sharing.</Heading>
      <p className="text-sm leading-relaxed text-ink-muted">Know someone who would feel at home here? Invite them to become part of SimbaCasa.</p>
      <p className="text-sm leading-relaxed text-ink-muted">Your personal invitation link can be shared with as many friends as you like.</p>
      {url && (
        <div>
          <p aria-label="Invitation link" className="field break-all select-all text-sm">{url}</p>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">Only share this with people you’d welcome into your own home.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary gap-2" onClick={() => share(url)}><InviteIcon kind="copy" /> Copy link</button>
            <button type="button" className="btn btn-secondary gap-2" onClick={() => share(url, true)}><InviteIcon kind="share" /> Share</button>
            <a className="btn btn-secondary gap-2" target="_blank" rel="noopener noreferrer" onClick={() => setShared(true)}
               href={`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent("Join me on SimbaCasa")}`}><InviteIcon kind="telegram" /> Telegram</a>
          </div>
        </div>
      )}
      {!invitation && !error && <p role="status" className="text-sm text-ink-muted">Loading invitation link…</p>}
      {invitation && !url && <p className="text-sm text-ink-muted">Your invitation link is disabled.</p>}
      {status && <Notification tone="success">{status}</Notification>}
      {error && <RetroError>{error}</RetroError>}
      {invitation && <SharedInvitationInbox />}
      <details className="text-sm" open={standalone || undefined}>
        <summary className="min-h-11 cursor-pointer py-3 font-retro text-xl text-petrol">Your invitations</summary>
        {invitation && (count ? (
          <>
            <p className="text-ink-muted">{count === 1 ? "1 person has joined through your invitation." : `${count} people have joined through your invitation.`}</p>
            <ul className="mt-2 space-y-1">
              {invitation.history.map(({ id, name, image, joinedAt }) => (
                <li key={id} className="flex items-start gap-3 border-t border-line py-2">
                  <Avatar name={name} image={image} size={40} />
                  <div className="min-w-0 flex-1">
                    <p className="break-words">{name?.trim() || "A member"} joined SimbaCasa through your invitation!</p>
                    <time className="block text-xs text-ink-muted" dateTime={joinedAt}>
                      {new Date(joinedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Berlin" })}
                    </time>
                    <Link href={`/members/${encodeURIComponent(id)}`} className="v6-link inline-flex min-h-11 items-center"
                      aria-label={name ? `View profile of ${name}` : "View profile"}>View profile</Link>
                  </div>
                </li>
              ))}
            </ul>
          </>
        ) : <p className="text-ink-muted">No one has joined through your invitation yet.</p>)}
        {url && <p className="mt-2 text-ink-muted">Don&apos;t recognise someone? You can replace your invitation link.</p>}
        {url && (confirming ? (
          <div className="mt-2">
            <p className="text-ink-muted">Replacing your link will make the old one stop working.</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => setConfirming(false)}>Cancel</button>
              <button type="button" className="btn btn-primary" disabled={busy} onClick={regenerate}>Replace link</button>
            </div>
          </div>
        ) : <button type="button" className="v6-link action-text min-h-11" onClick={() => setConfirming(true)}>Replace link</button>)}
      </details>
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
  return <RetroDialog title="Invite a Friend" writing lockScroll onClose={onClose}><InvitePanel /></RetroDialog>;
}

export function InviteTrigger({ className, children }: { className?: string; children?: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button type="button" ref={trigger} className={className} aria-haspopup="dialog" onClick={() => setOpen(true)}>{children ?? "Invite a Friend"}</button>
      {open && <InviteDialog onClose={() => {
        setOpen(false);
        requestAnimationFrame(() => trigger.current?.focus({ preventScroll: true }));
      }} />}
    </>
  );
}
