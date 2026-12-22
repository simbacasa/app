"use client";

import { useState, type FormEvent } from "react";
import { RetroDialog } from "./v6/retro-dialog";
import type { SharedPostKind } from "@/lib/shared-posts";

export function SharePost({ path, title, detail }: { path: string; title: string; detail?: string }) {
  const [url, setUrl] = useState("");
  const [message, setMessage] = useState("");
  async function share(native: boolean) {
    try {
      if (native && typeof navigator.share === "function") await navigator.share({ title, url });
      else {
        await navigator.clipboard.writeText(url);
        setMessage("Link copied.");
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) setMessage("Select and copy the link above.");
    }
  }
  return <>
    <button type="button" className="v6-link inline-flex min-h-11 items-center gap-2 text-sm" aria-haspopup="dialog"
      onClick={() => { setMessage(""); setUrl(new URL(path, window.location.origin).href); }}>
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="currentColor" shapeRendering="crispEdges">
        <path d="M9 1h2v2h2v2h2v2h-2v2h-2v2H9V7H6v1H4v2H2v3H1V9h1V7h2V5h2V4h3z" />
      </svg>
      Share post
    </button>
    {url && <RetroDialog title="Share post" onClose={() => setUrl("")} lockScroll>
      <div className="space-y-3">
        <div><h2 className="v6-h2 break-words">{title}</h2>{detail && <p className="text-sm text-ink-muted">{detail}</p>}</div>
        <input aria-label="Post link" className="field text-sm" readOnly value={url} onFocus={event => event.currentTarget.select()} />
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-secondary" onClick={() => void share(false)}>Copy link</button>
          <a className="btn btn-secondary" target="_blank" rel="noopener noreferrer" href={`https://wa.me/?text=${encodeURIComponent(url)}`}>WhatsApp</a>
          <a className="btn btn-secondary" target="_blank" rel="noopener noreferrer" href={`https://t.me/share/url?url=${encodeURIComponent(url)}`}>Telegram</a>
          {typeof navigator.share === "function" && <button type="button" className="btn btn-secondary" onClick={() => void share(true)}>Share…</button>}
        </div>
        {message && <p role="status" className="text-sm">{message}</p>}
      </div>
    </RetroDialog>}
  </>;
}

export function RequestPostInvitation({ kind, postId }: { kind: SharedPostKind; postId: number }) {
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError("");
    try {
      const result = await fetch("/api/shared-invitations", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...form, kind, postId }),
      });
      if (!result.ok) throw new Error((await result.json()).error);
      setSent(true);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Couldn’t start your request.");
    } finally { setBusy(false); }
  }

  return <>
    <button type="button" className="btn btn-secondary" aria-haspopup="dialog" onClick={() => { setOpen(true); setError(""); }}>Request an invitation</button>
    {open && <RetroDialog title="Request an invitation" lockScroll onClose={() => { if (!busy) setOpen(false); }} busy={busy}>
      {sent ? <div role="status" className="space-y-2"><h2 className="v6-h2">Check your email.</h2><p>Confirm your email address to send your request.</p></div>
        : <form onSubmit={submit} className="space-y-3">
          <p>Your request will be sent to the member who created this post.</p>
          <label className="block"><span className="label">First name</span><input className="field" name="firstName" required autoComplete="given-name" maxLength={64} /></label>
          <label className="block"><span className="label">Email address</span><input type="email" className="field" name="email" required autoComplete="email" maxLength={254} /></label>
          <label className="block"><span className="label">A little note</span><textarea rows={3} className="field" name="note" required maxLength={600} placeholder="Tell the member a little about yourself." /></label>
          {error && <p role="alert" className="text-sm">{error}</p>}
          <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? "Sending…" : "Send verification email"}</button>
        </form>}
    </RetroDialog>}
  </>;
}
