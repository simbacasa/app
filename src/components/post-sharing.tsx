"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { RetroDialog } from "./v6/retro-dialog";
import type { SharedPostKind } from "@/lib/shared-posts";
import { sharingImagePath, type PersonalArtwork } from "@/lib/sharing-paths";

function ShareIcon() {
  return <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="currentColor" shapeRendering="crispEdges">
    <path d="M9 1h2v2h2v2h-2v2H9V7H6v1H4v2H2v3H1V9h1V7h2V5h2V4h3z" />
  </svg>;
}

/** Share a post that anyone may already see. */
export function SharePost({ path, title, detail }: { path: string; title: string; detail?: string }) {
  const [open, setOpen] = useState(false);
  const kind = path.startsWith("/share/search/") ? "search" : "offer";
  return <>
    <button type="button" className="v6-link inline-flex min-h-11 items-center gap-2 text-sm" aria-haspopup="dialog"
      onClick={() => setOpen(true)}>
      <ShareIcon />
      Share post
    </button>
    {open && <RetroDialog title="Share post" onClose={() => setOpen(false)} wide lockScroll seafoam compactTitleBar>
      <ShareOptions kind={kind} path={path} title={title} detail={detail} />
    </RetroDialog>}
  </>;
}

/** Share your own post. Until the owner has said yes, only members can open its link. */
export function ShareOwnPost({ kind, id, title, detail, isPublic, className = "btn btn-secondary" }: {
  kind: SharedPostKind; id: number; title: string; detail?: string; isPublic: boolean; className?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [everyone, setEveryone] = useState(isPublic);
  const [saved, setSaved] = useState(isPublic);
  const [choosing, setChoosing] = useState(!isPublic);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // The edit form can change it too.
  if (saved !== isPublic) {
    setSaved(isPublic);
    setEveryone(isPublic);
  }

  function start() {
    setChoosing(!everyone);
    setError("");
    setOpen(true);
  }

  async function choose(next: boolean) {
    setError("");
    if (next !== everyone) {
      setBusy(true);
      try {
        const response = await fetch(`/api/post-sharing/${kind}/${id}`, {
          method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ isPublic: next }),
        });
        if (!response.ok) throw new Error();
        setEveryone(next);
        router.refresh();
      } catch {
        setError("Couldn’t change that. Please try again.");
        return;
      } finally { setBusy(false); }
    }
    setChoosing(false);
  }

  return <>
    <button type="button" className={`${className} gap-2`} aria-haspopup="dialog" aria-label={`Share ${title}`} onClick={start}>
      <ShareIcon /> Share
    </button>
    {open && <RetroDialog title="Share post" onClose={() => { if (!busy) setOpen(false); }} busy={busy} wide lockScroll seafoam compactTitleBar>
      {choosing ? <div className="space-y-3">
        <h2 className="v6-h2">Who can open your link?</h2>
        <button type="button" className={choiceClass} disabled={busy} onClick={() => void choose(true)}>
          <span className="block font-medium text-petrol">Anyone with the link</span>
          <span className="block text-sm text-ink-muted">Friends outside SimbaCasa see a short preview of your post. Your profile, address and contact details stay private.</span>
        </button>
        <button type="button" className={choiceClass} disabled={busy} onClick={() => void choose(false)}>
          <span className="block font-medium text-petrol">SimbaCasa members only</span>
          <span className="block text-sm text-ink-muted">People need to sign in to see your post.{everyone && " Your public link stops working, but copies already shared may remain."}</span>
        </button>
        {error && <p role="alert" className="text-sm">{error}</p>}
      </div> : <ShareOptions kind={kind} path={everyone ? `/share/${kind}/${id}` : kind === "offer" ? `/listing/${id}` : `/requests/${id}`}
        title={title} detail={detail} membersOnly={!everyone} audience={<p className="flex flex-wrap items-center gap-x-2 text-sm">
          {everyone ? "Anyone with the link can see a short preview." : "Only SimbaCasa members can open this link."}
          <button type="button" className="v6-link min-h-11" onClick={() => setChoosing(true)}>Change</button>
        </p>} />}
    </RetroDialog>}
  </>;
}

const choiceClass = "block w-full space-y-1 border border-line-strong bg-paper px-4 py-3 text-left hover:border-petrol hover:bg-petrol-tint focus-visible:outline-2";

const artworkLabels = { illustration: "SimbaCasa illustration", photo: "My profile picture", lion: "My little lion" } as const;

function ShareOptions({ kind, path, title, detail, audience, membersOnly = false }: {
  kind: SharedPostKind; path: string; title: string; detail?: string; audience?: ReactNode; membersOnly?: boolean;
}) {
  const url = new URL(path, window.location.origin).href;
  const [message, setMessage] = useState("");
  const [options, setOptions] = useState<PersonalArtwork[]>([]);
  const [artwork, setArtwork] = useState<keyof typeof artworkLabels>("illustration");
  const [preview, setPreview] = useState<{ artwork: PersonalArtwork; url: string }>();
  const [previewFailed, setPreviewFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const alive = useRef(true);
  const linkField = useRef<HTMLInputElement>(null);

  useEffect(() => {
    alive.current = true;
    const controller = new AbortController();
    if (path.startsWith("/share/search/")) {
      fetch(`/api/sharing${path}/options`, { signal: controller.signal, cache: "no-store" })
        .then(async response => {
          if (response.ok && !controller.signal.aborted) {
            const values: PersonalArtwork[] = await response.json();
            if (!controller.signal.aborted) setOptions(values);
          }
        })
        .catch(() => undefined);
    }
    return () => { alive.current = false; controller.abort(); };
  }, [path]);

  useEffect(() => {
    if (artwork === "illustration") return;
    const controller = new AbortController();
    let objectUrl: string | undefined;
    fetch(sharingImagePath(path, "portrait"), {
      method: "POST", headers: { "X-Sharing-Artwork": artwork }, signal: controller.signal, cache: "no-store",
    }).then(async response => {
      if (!response.ok) throw new Error("Image unavailable");
      const image = await response.blob();
      if (controller.signal.aborted) return;
      objectUrl = URL.createObjectURL(image);
      setPreview({ artwork, url: objectUrl });
    }).catch(() => {
      if (!controller.signal.aborted) setPreviewFailed(true);
    });
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [artwork, path]);

  async function share(native: boolean) {
    try {
      if (native && typeof navigator.share === "function") await navigator.share({ title, url });
      else {
        await navigator.clipboard.writeText(url);
        setMessage("Link copied.");
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        linkField.current?.select();
        setMessage("Copy the selected link.");
      }
    }
  }

  async function save(format: "portrait" | "story") {
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch(sharingImagePath(path, format), artwork === "illustration" ? { cache: "no-store" } : {
        method: "POST", headers: { "X-Sharing-Artwork": artwork }, cache: "no-store",
      });
      if (!response.ok) throw new Error("Image unavailable");
      const image = await response.blob();
      if (!alive.current) return;
      const download = document.createElement("a");
      const downloadUrl = URL.createObjectURL(image);
      download.href = downloadUrl;
      download.download = format === "story" ? "SimbaCasa-story.png" : "SimbaCasa-sharing-card.png";
      document.body.append(download);
      download.click();
      download.remove();
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 30_000);
    } catch {
      if (alive.current) setMessage("Couldn’t save the image. Check that the post is still available and try again.");
    } finally {
      if (alive.current) setSaving(false);
    }
  }

  const image = artwork === "illustration" ? sharingImagePath(path, "portrait")
    : preview?.artwork === artwork ? preview.url : undefined;

  return <div className="space-y-4">
      <div><h2 className="v6-h2 break-words">{title}</h2>{detail && <p className="text-sm text-ink-muted">{detail}</p>}</div>
      <section className="space-y-2" aria-label="Share link">
        <h3 className="v6-h3">Share link</h3>
        {audience}
        <input ref={linkField} aria-label="Post link" className="field text-sm" readOnly value={url} onFocus={event => event.currentTarget.select()} />
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-primary" onClick={() => void share(false)}>Copy link</button>
          <a className="btn btn-secondary" target="_blank" rel="noopener noreferrer" href={`https://wa.me/?text=${encodeURIComponent(url)}`}>WhatsApp</a>
          <a className="btn btn-secondary" target="_blank" rel="noopener noreferrer" href={`https://t.me/share/url?url=${encodeURIComponent(url)}`}>Telegram</a>
          {typeof navigator.share === "function" && <button type="button" className="btn btn-secondary" onClick={() => void share(true)}>Share…</button>}
        </div>
        {message && <p role="status" className="text-sm">{message}</p>}
      </section>
      {!membersOnly && <section className="space-y-2" aria-label="Share image">
        <h3 className="v6-h3">Share image</h3>
        <div className="grid items-start grid-cols-[minmax(66px,28%)_minmax(0,1fr)] gap-2 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-4">
          <div className="aspect-[4/5] grid place-items-center bg-paper">
            {image && !previewFailed
              // eslint-disable-next-line @next/next/no-img-element
              ? <img key={image} className="block h-full w-full object-contain" src={image} width="1080" height="1350" alt="Preview of sharing card"
                  onError={() => setPreviewFailed(true)} />
              : <p className="p-1 text-center text-xs text-ink-muted" role="status">{previewFailed ? "Preview unavailable." : "Preparing preview…"}</p>}
          </div>
          <div className="min-w-0 space-y-2">
            {options.length > 0 && <fieldset className="space-y-1">
              <legend className="label">Artwork</legend>
              {(["illustration", ...options] as const).map(option => <label key={option}
                className="flex min-h-11 cursor-pointer items-center gap-2 border border-line px-2 text-sm leading-tight has-checked:border-petrol has-checked:bg-petrol-tint focus-within:outline-2">
                <input type="radio" name="sharing-artwork" checked={option === artwork} disabled={saving}
                  onChange={() => { setArtwork(option); setPreview(undefined); setPreviewFailed(false); }} />
                {artworkLabels[option]}
              </label>)}
            </fieldset>}
            {artwork === "photo" && <p className="text-sm">Anyone who receives this image can see and redistribute your photo.</p>}
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn btn-secondary max-w-full whitespace-normal" disabled={saving} onClick={() => void save("portrait")}>Save sharing card</button>
              <button type="button" className="btn btn-secondary max-w-full whitespace-normal" disabled={saving} onClick={() => void save("story")}>Save story</button>
            </div>
            <p className="text-sm text-ink-muted">For Instagram Stories, save the story and add the copied post link with Instagram’s link sticker.</p>
          </div>
        </div>
      </section>}
    </div>;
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
    {open && <RetroDialog title="Request an invitation" writing={!sent} lockScroll onClose={() => { if (!busy) setOpen(false); }} busy={busy}>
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
