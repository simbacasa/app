"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { mixSkyColour } from "@/lib/atmospheric-palette";
import { RetroDialog } from "./v6/retro-dialog";
import type { SharedPostKind } from "@/lib/shared-posts";
import { sharingFormats, sharingImagePath, sharingSkies, sharingSky, sharingSkyColours, type PersonalArtwork, type SharingFormat, type SharingSky } from "@/lib/sharing-paths";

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
    {open && <RetroDialog title="Share post" onClose={() => setOpen(false)} writing wide lockScroll seafoam compactTitleBar>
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
    {open && <RetroDialog title="Share post" onClose={() => { if (!busy) setOpen(false); }} busy={busy} writing={!choosing} wide lockScroll seafoam compactTitleBar>
      {choosing ? <div className="space-y-3">
        <h2 className="v6-h2">Who can open your link?</h2>
        <button type="button" className={choiceClass} disabled={busy} onClick={() => void choose(true)}>
          <span className="block font-medium text-petrol">Anyone with the link</span>
          <span className="block text-sm text-ink-muted">Friends outside SimbaCasa see a short preview with {kind === "offer" ? "your photo and dates. The price" : "the city and your dates. Your budget"}, your profile, address and contact details stay private.</span>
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
  // WhatsApp and Telegram remember the preview of an address. A fresh ending shows the post as it is now.
  const [version] = useState(() => Math.floor(Date.now() / 60_000).toString(36));
  const [sky, setSky] = useState(() => sharingSky(null, kind));
  const chosenSky = sky === sharingSky(null, kind) ? "" : `&sky=${sky}`;
  const url = new URL(membersOnly ? path : `${path}?v=${version}${chosenSky}`, window.location.origin).href;
  const [message, setMessage] = useState("");
  const [options, setOptions] = useState<PersonalArtwork[]>([]);
  const [artwork, setArtwork] = useState<keyof typeof artworkLabels>("illustration");
  const [instagram, setInstagram] = useState(false);
  const [format, setFormat] = useState<InstagramFormat>("story");
  // Showing the link preview also has it drawn before a chat app asks for it.
  const preview = usePicture(path, "landscape", sky, "illustration", !membersOnly);
  const picture = usePicture(path, format, sky, artwork, instagram);
  const linkField = useRef<HTMLInputElement>(null);

  useEffect(() => {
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
    return () => controller.abort();
  }, [path]);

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

  const artworkChoice = <>
    {options.length > 0 && <fieldset className="space-y-1">
      <legend className="label">Artwork</legend>
      {(["illustration", ...options] as const).map(option => <label key={option}
        className="flex min-h-11 cursor-pointer items-center gap-2 border border-line px-2 text-sm leading-tight has-checked:border-petrol has-checked:bg-petrol-tint focus-within:outline-2">
        <input type="radio" name="sharing-artwork" checked={option === artwork} onChange={() => setArtwork(option)} />
        {artworkLabels[option]}
      </label>)}
    </fieldset>}
    {artwork === "photo" && <p className="text-sm">Anyone who receives this image can see and redistribute your photo.</p>}
  </>;

  const skyChoice = <fieldset className="grid grid-cols-3 gap-2">
    <legend className="sr-only">Sky in the picture</legend>
    {sharingSkies.map(option => <label key={option} className="cursor-pointer border border-line-strong bg-paper p-1 text-center font-retro leading-tight has-checked:border-petrol has-checked:bg-petrol-tint has-checked:outline-1 has-checked:outline-petrol has-focus-visible:outline-2">
      <input type="radio" className="sr-only" name="sharing-sky" checked={option === sky} onChange={() => { setMessage(""); setSky(option); }} />
      <span aria-hidden="true" className="mb-1 block h-4" style={{ background: skyBands(option) }} />
      {skyLabels[option]}
    </label>)}
  </fieldset>;

  if (instagram) return <ShareOnInstagram url={url} picture={picture} format={format} onFormat={setFormat} artworkChoice={artworkChoice} skyChoice={skyChoice}
    onBack={() => { setMessage(""); setInstagram(false); }} />;

  return <div className="space-y-4">
    <div>
      <h2 className="v6-h2 line-clamp-2 break-words">{title}</h2>
      {detail && <p className="text-sm text-ink-muted">{detail}</p>}
      {audience}
    </div>
    {!membersOnly && <div className="space-y-2"><PicturePreview picture={preview} format="landscape" />{skyChoice}</div>}
    <div className="flex gap-2">
      <input ref={linkField} aria-label="Post link" className="field min-w-0 flex-1 text-sm" readOnly value={url} onFocus={event => event.currentTarget.select()} />
      <button type="button" className="btn btn-primary shrink-0" onClick={() => void share(false)}>Copy link</button>
    </div>
    <div className="grid auto-cols-fr grid-flow-col gap-2">
      <a className={optionClass} target="_blank" rel="noopener noreferrer" href={`https://wa.me/?text=${encodeURIComponent(url)}`}><OptionIcon src="/icons/sharing/whatsapp.png" />WhatsApp</a>
      <a className={optionClass} target="_blank" rel="noopener noreferrer" href={`https://t.me/share/url?url=${encodeURIComponent(url)}`}><OptionIcon src="/icons/navigation/telegram.png" />Telegram</a>
      {!membersOnly && <button type="button" className={optionClass} onClick={() => setInstagram(true)}><OptionIcon src="/icons/sharing/instagram.png" />Instagram</button>}
      {typeof navigator.share === "function" && <button type="button" className={optionClass} onClick={() => void share(true)}><OptionIcon src="/icons/sharing/more.png" />More</button>}
    </div>
    {message && <p role="status" className="text-sm">{message}</p>}
  </div>;
}

const skyLabels = { sunrise: "Sunrise", day: "Day", sunset: "Sunset" } as const;

/** The same colours as in the picture, in whole pixel bands. */
function skyBands(sky: SharingSky) {
  const [upper, horizon] = sharingSkyColours[sky];
  const bands = [0, 1 / 3, 2 / 3, 1].map((amount, index) => `${mixSkyColour(upper, horizon, amount)} ${index * 4}px ${(index + 1) * 4}px`);
  return `linear-gradient(${bands.join(", ")})`;
}

const optionClass = "btn btn-secondary min-w-0 flex-col gap-1.5 px-1 py-2.5 text-[min(1rem,4vw)]!";

function OptionIcon({ src }: { src: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" width={32} height={32} className="[image-rendering:pixelated]" />;
}

type InstagramFormat = "story" | "portrait";
const instagramFormats = { story: "Story", portrait: "Feed post" } as const;
const previewLabels = { story: "Preview of your story", portrait: "Preview of your feed post", landscape: "Preview of your link in a chat" } as const;

type Picture = { file: File | null; url: string | null; failed: boolean };

/** Fetched before anyone taps, because Safari only opens the share menu straight from a tap. */
function usePicture(path: string, format: SharingFormat, sky: SharingSky, artwork: keyof typeof artworkLabels, wanted: boolean): Picture {
  const key = [path, format, sky, artwork].join(" ");
  const [loaded, setLoaded] = useState<Picture & { key: string; format: SharingFormat }>();

  useEffect(() => {
    if (!wanted) return;
    const controller = new AbortController();
    let url: string | null = null;
    fetch(sharingImagePath(path, format, sky), {
      signal: controller.signal, cache: "no-store",
      ...(artwork === "illustration" ? {} : { method: "POST", headers: { "X-Sharing-Artwork": artwork } }),
    }).then(async response => {
      if (!response.ok) throw new Error("Image unavailable");
      const image = await response.blob();
      if (controller.signal.aborted) return;
      url = URL.createObjectURL(image);
      const name = format === "story" ? "SimbaCasa-story.png" : "SimbaCasa-post.png";
      setLoaded({ key, format, url, failed: false, file: new File([image], name, { type: image.type }) });
    }).catch(() => {
      if (!controller.signal.aborted) setLoaded({ key, format, url: null, failed: true, file: null });
    });
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [artwork, format, key, path, sky, wanted]);

  if (loaded?.key === key) return loaded;
  // The picture before stays in view until the new one is ready, but can't be shared any more.
  return { file: null, url: loaded?.format === format ? loaded.url : null, failed: false };
}

function savePicture(file: File) {
  const download = document.createElement("a");
  const url = URL.createObjectURL(file);
  download.href = url;
  download.download = file.name;
  document.body.append(download);
  download.click();
  download.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

function PicturePreview({ picture, format }: { picture: Picture; format: SharingFormat }) {
  const { width, height } = sharingFormats[format];
  return <div className="grid place-items-center bg-paper" style={{ aspectRatio: `${width} / ${height}` }}>
    {picture.url
      // eslint-disable-next-line @next/next/no-img-element
      ? <img className="block h-full w-full object-contain" src={picture.url} width={width} height={height} alt={previewLabels[format]} />
      : <p className="p-1 text-center text-xs text-ink-muted" role="status">{picture.failed ? "Picture unavailable. Check that the post is still online and try again." : "Preparing preview…"}</p>}
  </div>;
}

/** Websites can't open Instagram's editor. A phone's share menu can hand it the picture. */
function ShareOnInstagram({ url, picture, format, onFormat, artworkChoice, skyChoice, onBack }: {
  url: string; picture: Picture; format: InstagramFormat; onFormat: (format: InstagramFormat) => void; artworkChoice: ReactNode; skyChoice: ReactNode; onBack: () => void;
}) {
  const [message, setMessage] = useState("");
  const { file } = picture;
  // Computers can have a share menu too, but Instagram isn't in it.
  const phone = window.matchMedia("(pointer: coarse)").matches && typeof navigator.canShare === "function"
    && navigator.canShare({ files: [file ?? new File(["x"], "picture.png", { type: "image/png" })] });

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      return true;
    } catch { return false; }
  }

  async function share() {
    if (!file) return;
    setMessage("");
    // Both have to start in the same tap, so the copy isn't awaited first.
    const copying = copy();
    try {
      // Only the picture. With a title, text or link Instagram may not offer everything.
      await navigator.share({ files: [file] });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        savePicture(file);
        setMessage("The share menu didn’t open, so we saved the picture instead. Add it in Instagram.");
        return;
      }
    }
    setMessage(await copying ? "Link copied." : "Tap “Copy link” to get your link.");
  }

  return <div className="space-y-3">
    <h2 className="v6-h2">Share it on Instagram.</h2>
    <fieldset className="grid grid-cols-2 gap-2">
      <legend className="sr-only">Story or feed post</legend>
      {(["story", "portrait"] as const).map(option => <label key={option}
        className="flex min-h-11 cursor-pointer items-center justify-center border border-line-strong bg-paper font-retro text-lg has-checked:border-petrol has-checked:bg-petrol-tint focus-within:outline-2">
        <input type="radio" className="sr-only" name="instagram-format" checked={option === format} onChange={() => { setMessage(""); onFormat(option); }} />
        {instagramFormats[option]}
      </label>)}
    </fieldset>
    {skyChoice}
    <div className="grid items-start grid-cols-[minmax(0,46%)_minmax(0,1fr)] gap-3 sm:grid-cols-[13rem_minmax(0,1fr)] sm:gap-5">
      <PicturePreview picture={picture} format={format} />
      <div className="min-w-0 space-y-3">
        <ol className="list-decimal space-y-1.5 pl-5 text-sm">
          {phone ? <>
            <li>Tap “Share picture”. We copy your link too.</li>
            <li>Choose Instagram, then {format === "story" ? "Story" : "Post"}.</li>
          </> : <>
            <li>Save the picture and copy your link.</li>
            <li>Send both to your phone and add the picture {format === "story" ? "to your story" : "to a new post"}.</li>
          </>}
          <li>{format === "story" ? "Add a link sticker, paste your link and place it under the city."
            : "Write your caption. Links can’t be tapped there, so invite people to message you."}</li>
        </ol>
        {artworkChoice}
      </div>
    </div>
    <div className="flex flex-wrap gap-2">
      {phone ? <button type="button" className="btn btn-primary" disabled={!file} onClick={() => void share()}>Share picture</button>
        : <button type="button" className="btn btn-primary" disabled={!file} onClick={() => file && savePicture(file)}>Save picture</button>}
      <button type="button" className="btn btn-secondary" onClick={() => void copy().then(copied => setMessage(copied ? "Link copied." : "Couldn’t copy the link. Go back to select it."))}>Copy link</button>
      <button type="button" className="btn btn-secondary" onClick={onBack}>Back</button>
    </div>
    {message && <p role="status" className="text-sm">{message}</p>}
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
