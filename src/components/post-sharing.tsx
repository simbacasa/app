"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { mixSkyColour } from "@/lib/atmospheric-palette";
import { BackChevron } from "./v6/back-link";
import { RetroDialog } from "./v6/retro-dialog";
import type { SharedPostKind } from "@/lib/shared-posts";
import { sharingFormats, sharingImagePath, sharingSkies, sharingSky, sharingSkyColours, type PersonalArtwork, type SharingSky } from "@/lib/sharing-paths";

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

const artworkLabels = { illustration: "Illustration", photo: "My photo", lion: "My little lion" } as const;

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
  // Showing the link preview also has it drawn before a chat app asks for it.
  const { picture: preview, started } = usePictures(path, "landscape", sky, "illustration", !membersOnly);
  const [storyOpened, setStoryOpened] = useState(false);
  const { picture } = usePictures(path, "story", sky, artwork, started || storyOpened);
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
    {options.length > 0 && <fieldset className="grid gap-2">
      <legend className="sr-only">Artwork</legend>
      {(["illustration", ...options] as const).map(option => <label key={option}
        className="flex min-h-11 cursor-pointer items-center justify-center border border-line-strong bg-paper px-1 text-center font-retro leading-tight has-checked:border-petrol has-checked:bg-petrol-tint has-checked:outline-1 has-checked:outline-petrol has-focus-visible:outline-2">
        <input type="radio" className="sr-only" name="sharing-artwork" checked={option === artwork} onChange={() => setArtwork(option)} />
        {artworkLabels[option]}
      </label>)}
    </fieldset>}
    {artwork === "photo" && <p className="text-sm">Anyone who receives this image can see and redistribute your photo.</p>}
  </>;

  const skyChoice = <fieldset className={`grid gap-2 ${instagram ? "" : "grid-cols-3"}`}>
    <legend className="sr-only">Sky in the picture</legend>
    {sharingSkies.map(option => <label key={option} className="cursor-pointer border border-line-strong bg-paper p-1 text-center font-retro leading-tight has-checked:border-petrol has-checked:bg-petrol-tint has-checked:outline-1 has-checked:outline-petrol has-focus-visible:outline-2">
      <input type="radio" className="sr-only" name="sharing-sky" checked={option === sky} onChange={() => { setMessage(""); setSky(option); }} />
      <span aria-hidden="true" className="mb-1 block h-4" style={{ background: skyBands(option) }} />
      {skyLabels[option]}
    </label>)}
  </fieldset>;

  if (instagram) return <ShareOnInstagram url={url} picture={picture} artworkChoice={artworkChoice} skyChoice={skyChoice}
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
      {!membersOnly && <button type="button" className={optionClass} onClick={() => { setStoryOpened(true); setInstagram(true); }}><OptionIcon src="/icons/sharing/instagram.png" />Instagram</button>}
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

const previewLabels = { story: "Preview of your story", landscape: "Preview of your link in a chat" } as const;

type Picture = { file: File | null; url: string | null; failed: boolean };

/**
 * Loads the picture with every sky, the chosen one first, so that changing the sky takes no time.
 * It also has to be here before anyone taps Save, because Safari only opens the share menu straight from a tap.
 */
function usePictures(path: string, format: keyof typeof previewLabels, sky: SharingSky, artwork: keyof typeof artworkLabels, wanted: boolean) {
  const key = [path, format, artwork].join(" ");
  const [loaded, setLoaded] = useState<{ key: string; skies: Partial<Record<SharingSky, Picture>> }>({ key, skies: {} });
  const chosen = useRef(sky);
  useEffect(() => { chosen.current = sky; }, [sky]);

  useEffect(() => {
    if (!wanted) return;
    const controller = new AbortController();
    const urls: string[] = [];
    async function load(option: SharingSky) {
      let picture: Picture = { file: null, url: null, failed: true };
      try {
        const response = await fetch(sharingImagePath(path, format, option), {
          signal: controller.signal, cache: "no-store",
          ...(artwork === "illustration" ? {} : { method: "POST", headers: { "X-Sharing-Artwork": artwork } }),
        });
        if (!response.ok) throw new Error("Image unavailable");
        const image = await response.blob();
        if (controller.signal.aborted) return;
        const url = URL.createObjectURL(image);
        urls.push(url);
        picture = { url, failed: false, file: new File([image], `SimbaCasa-${format}.jpg`, { type: image.type }) };
      } catch {
        if (controller.signal.aborted) return;
      }
      setLoaded(current => ({ key, skies: { ...(current.key === key ? current.skies : {}), [option]: picture } }));
    }
    const first = chosen.current;
    void load(first).then(() => sharingSkies.filter(option => option !== first).forEach(option => void load(option)));
    return () => {
      controller.abort();
      urls.forEach(url => URL.revokeObjectURL(url));
    };
  }, [artwork, format, key, path, wanted]);

  const skies = loaded.key === key ? loaded.skies : {};
  // The picture from before stays in view until the new one is ready, but can't be saved any more.
  const [shown, setShown] = useState(sky);
  if (shown !== sky && skies[sky]) setShown(sky);
  const picture: Picture = skies[sky] ?? { file: null, url: loaded.skies[shown]?.url ?? null, failed: false };
  return { picture, started: Object.keys(skies).length > 0 };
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

function PicturePreview({ picture, format }: { picture: Picture; format: keyof typeof previewLabels }) {
  const { width, height } = sharingFormats[format];
  return <div className="grid place-items-center bg-paper" style={{ aspectRatio: `${width} / ${height}` }}>
    {picture.url
      // eslint-disable-next-line @next/next/no-img-element
      ? <img className="block h-full w-full object-contain" src={picture.url} width={width} height={height} alt={previewLabels[format]} />
      : <p className="p-1 text-center text-xs text-ink-muted" role="status">{picture.failed ? "Picture unavailable. Check that the post is still online and try again." : "Preparing preview…"}</p>}
  </div>;
}

const isAppleTouch = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

/**
 * Websites can't open Instagram's editor. People save the picture and add it there.
 * Only for stories: a feed post can't carry a link. Its picture is still there as the "portrait" format.
 */
function ShareOnInstagram({ url, picture, artworkChoice, skyChoice, onBack }: {
  url: string; picture: Picture; artworkChoice: ReactNode; skyChoice: ReactNode; onBack: () => void;
}) {
  const [message, setMessage] = useState("");
  const { file } = picture;
  // On an iPhone or iPad a download lands in Files. Only the system's own menu saves to Photos.
  const menu = isAppleTouch() && typeof navigator.canShare === "function"
    && navigator.canShare({ files: [file ?? new File(["x"], "picture.jpg", { type: "image/jpeg" })] });

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setMessage("Link copied.");
    } catch { setMessage("Couldn’t copy the link. Go back to select it."); }
  }

  async function save() {
    if (!file) return;
    setMessage("");
    if (!menu) {
      savePicture(file);
      return;
    }
    try {
      // Only the picture. With a title, text or link the menu may not offer everything.
      await navigator.share({ files: [file] });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) setMessage("The menu didn’t open. Touch and hold the picture to save it.");
    }
  }

  return <div className="space-y-3">
    <div className="flex items-center gap-3">
      <button type="button" aria-label="Back" className="btn btn-secondary size-[44px] shrink-0 !p-0" onClick={onBack}><BackChevron /></button>
      <h2 className="v6-h2">Share it in your story.</h2>
    </div>
    <div className="mx-auto grid max-w-md items-start grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] gap-3">
      <PicturePreview picture={picture} format="story" />
      <div className="space-y-3">
        {skyChoice}
        {artworkChoice}
      </div>
    </div>
    <div className="mx-auto max-w-md space-y-3">
      <div className="space-y-1">
        <button type="button" className="btn btn-primary w-full" disabled={!file} onClick={() => void save()}>Save picture</button>
        <p className="text-sm">{menu ? "Pick “Save Image” or Instagram in the menu." : "Then add it to your story on Instagram."}</p>
      </div>
      <div className="space-y-1">
        <button type="button" className="btn btn-secondary w-full" onClick={() => void copy()}>Copy link</button>
        <p className="text-sm">{message || "Paste it into a link sticker, so people can open your post."}</p>
      </div>
      <p role="status" className="sr-only">{message}</p>
    </div>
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
    <button type="button" className="btn btn-primary" aria-haspopup="dialog" onClick={() => { setOpen(true); setError(""); }}>Request an invitation</button>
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
