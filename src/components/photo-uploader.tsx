"use client";

import { Notification } from "@/components/v6/notification";
import { RetroError } from "@/components/v6/retro-error";
import { useSearchParams } from "next/navigation";
import { coverPosition, type CoverFraming } from "@/lib/property-details";
import { useRef, useState } from "react";
import { MAX_PHOTOS_PER_LISTING, MAX_PHOTO_BYTES, MAX_ORIGINAL_PHOTO_BYTES, MAX_LISTING_PHOTO_DIMENSION, photoUrl } from "@/lib/photos";

/**
 * Photos go straight from the browser to R2 via a presigned URL, so the image
 * bytes never pass through the Worker. Large images are downscaled here first:
 * a 12 MP phone photo is pointless on a listing card and would blow the 5 MB cap.
 */
const PHOTO_ACCEPT = "image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif";

export function PhotoUploader({
  keys,
  onChange, onBusyChange, framing, onFramingChange,
}: {
  keys: string[];
  framing?: CoverFraming | null;
  onFramingChange: (framing: CoverFraming | null) => void;
  onChange: (keys: string[]) => void;
  onBusyChange: (busy: boolean) => void;
}) {
  const de = useSearchParams()?.get("lang") === "de";
  const [framingOpen, setFramingOpen] = useState(false);
  const position = framing ?? { x: 50, y: 50 };
  const inFlight = useRef(false);
  const dragged = useRef<number | null>(null);
  const [progress, setProgress] = useState("");
  const [failed, setFailed] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previews, setPreviews] = useState<Record<string, string>>({});

  async function addFiles(files: FileList | File[] | null) {
    if (!files?.length || inFlight.current) return;
    setError(null);

    const room = MAX_PHOTOS_PER_LISTING - keys.length;
    if (room <= 0) {
      setError(`That's the limit of ${MAX_PHOTOS_PER_LISTING} photos.`);
      return;
    }

    inFlight.current = true;
    setBusy(true);
    onBusyChange(true);
    setFailed([]);
    if (files.length > room) setError(`Only ${room} more photographs can be added.`);
    const unsuccessful: File[] = [];
    const added: string[] = [];
    const newPreviews: Record<string, string> = {};

    for (const file of Array.from(files).slice(0, room)) {
      try {
        setProgress(`Preparing ${file.name}…`);
        if (file.size > MAX_ORIGINAL_PHOTO_BYTES) throw new Error(`"${file.name}" is over 20 MB.`);
        const resized = await downscale(file);
        setProgress(`Uploading ${file.name}…`);
        if (resized.size > MAX_PHOTO_BYTES) {
          throw new Error(`"${file.name}" is too large even after resizing.`);
        }

        const signResponse = await fetch("/api/photos/upload-url", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contentType: resized.type }),
        });
        if (!signResponse.ok) {
          const body = (await signResponse.json()) as { error?: string };
          throw new Error(body.error ?? "Couldn’t start the upload.");
        }
        const { uploadUrl, key } = (await signResponse.json()) as { uploadUrl: string; key: string };

        // Content-Type must match what was signed, or R2 rejects the PUT.
        const put = await fetch(uploadUrl, {
          method: "PUT",
          body: resized,
          headers: { "Content-Type": resized.type },
        });
        if (!put.ok) {
          throw new Error(`Couldn’t upload "${file.name}".`);
        }

        added.push(key);
        newPreviews[key] = URL.createObjectURL(resized);
      } catch (failure) {
        unsuccessful.push(file);
        setError(failure instanceof Error ? failure.message : `Couldn’t upload "${file.name}".`);
      }
    }

    setPreviews((p) => ({ ...p, ...newPreviews }));
    onChange([...keys, ...added]);
    setFailed(unsuccessful);
    setProgress("");
    inFlight.current = false;
    setBusy(false);
    onBusyChange(false);
  }

  function move(from: number, to: number) {
    if (busy || from === to || to < 0 || to >= keys.length) return;
    const reordered = [...keys];
    const [photo] = reordered.splice(from, 1);
    reordered.splice(to, 0, photo);
    onChange(reordered);
  }

  return (
    <div onDragOver={(event) => {
      if (event.dataTransfer.types.includes("Files")) event.preventDefault();
    }} onDrop={(event) => {
      if (!event.dataTransfer.files.length) return;
      event.preventDefault();
      void addFiles(event.dataTransfer.files);
    }}>
      <p className="mb-2 text-sm text-petrol">{de ? "Fotos im Querformat eignen sich am besten. Wähle ein paar Bilder, die einen Eindruck von deinem Zuhause vermitteln." : "Landscape photographs work best. Choose a few pictures that give people a feeling for your space."}</p>
      <p className="mb-2 text-xs text-ink-muted">{de ? "Empfohlen: 1600 × 1200 Pixel oder größer." : "Recommended: 1600 × 1200 pixels or larger."}</p>
      <p className="retro text-lg text-petrol" aria-live="polite">
        {String(keys.length).padStart(2, "0")} / {MAX_PHOTOS_PER_LISTING} photographs
      </p>
      {keys.length > 0 && (
        <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 mb-3">
          {keys.map((key, i) => (
            <div key={key} draggable={!busy} onDragStart={() => { dragged.current = i; }}
              onDragEnd={() => { dragged.current = null; }}
              onDragOver={(event) => { if (dragged.current !== null) event.preventDefault(); }}
              onDrop={(event) => {
                if (dragged.current === null) return;
                event.preventDefault();
                move(dragged.current, i);
                dragged.current = null;
              }} className="relative min-w-0 border border-line bg-paper p-1">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {/* Just uploaded: the local preview. Already saved: the stored photo. */}
              <img src={previews[key] ?? photoUrl(key, 400)} alt="" draggable={false} style={i === 0 ? { objectPosition: coverPosition(framing) } : undefined} className="aspect-[4/3] w-full object-cover bg-paper" />
              {i === 0 && (
                <span className="absolute left-1 top-1 bg-paper px-1 text-[10px] text-ink">
                  Cover
                </span>
              )}
              <button
                type="button" disabled={busy}
                onClick={() => onChange(keys.filter((k) => k !== key))}
                className="absolute right-1 top-1 size-8 border border-line bg-paper text-ink"
                aria-label="Remove photo"
              >
                ×
              </button>
              <div className="flex flex-wrap justify-between text-xs text-petrol">
                {i !== 0 && <button type="button" className="min-h-11 underline" disabled={busy} onClick={() => move(i, 0)}>Set cover</button>}
                <button type="button" className="min-h-11 px-1" disabled={busy || i === 0} onClick={() => move(i, i - 1)} aria-label={`Move photo ${i + 1} earlier`}>←</button>
                <button type="button" className="min-h-11 px-1" disabled={busy || i === keys.length - 1} onClick={() => move(i, i + 1)} aria-label={`Move photo ${i + 1} later`}>→</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {keys[0] && <div className="mb-3">
        <button type="button" className="v6-link min-h-11" aria-expanded={framingOpen} onClick={() => setFramingOpen(!framingOpen)}>
          {de ? "Ausschnitt des Titelbilds" : "Adjust cover framing"}
        </button>
        {framingOpen && <div className="grid max-w-xs gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={previews[keys[0]] ?? photoUrl(keys[0], 800)} alt={de ? "Titelbildvorschau" : "Cover photograph preview"}
            className="aspect-[4/3] w-full border border-petrol object-cover" style={{ objectPosition: coverPosition(position) }} />
          {(["x", "y"] as const).map(axis => <label key={axis} className="flex min-h-9 items-center justify-between gap-2 text-sm">
            {axis === "x" ? "Horizontal" : (de ? "Vertikal" : "Vertical")}
            <input type="range" min="0" max="100" value={position[axis]} onChange={event => onFramingChange({ ...position, [axis]: Number(event.target.value) })} />
          </label>)}
          <button type="button" className="v6-link min-h-11 justify-self-start" onClick={() => onFramingChange(null)}>{de ? "Zurücksetzen" : "Reset framing"}</button>
        </div>}
      </div>}

      <div className="flex flex-wrap gap-2">
        <label className="btn btn-secondary cursor-pointer">
          <input suppressHydrationWarning type="file" accept={PHOTO_ACCEPT} multiple hidden
                 disabled={busy || keys.length >= MAX_PHOTOS_PER_LISTING}
                 onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
          {busy ? "Uploading…" : "+ Add photographs"}
        </label>
        <label className="btn btn-secondary cursor-pointer sm:hidden">
          <input type="file" accept="image/*" capture="environment" hidden disabled={busy || keys.length >= MAX_PHOTOS_PER_LISTING}
            onChange={(event) => { void addFiles(event.target.files); event.target.value = ""; }} />
          Take a photograph
        </label>
      </div>
      {progress && <Notification icon="post" className="mt-2">{progress}</Notification>}
      {failed.length > 0 && <div className="mt-2 flex gap-3">
        <button type="button" className="v6-link min-h-11" onClick={() => void addFiles(failed)}>Retry failed uploads</button>
        <button type="button" className="v6-link min-h-11" onClick={() => { setFailed([]); setError(null); }}>Dismiss</button>
      </div>}
      <p className="mt-2 text-xs text-ink-faint">
        Add 1–{MAX_PHOTOS_PER_LISTING} photographs, up to 20 MB each. We suggest 4–8.
      </p>
      {error && <RetroError className="mt-1.5">{error}</RetroError>}
    </div>
  );
}

/** Downscale to at most MAX_DIMENSION on the long edge, re-encoded as JPEG. */
async function downscale(file: File): Promise<File> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error(`Couldn’t read "${file.name}". Use a supported, undamaged photograph.`);
  }
  const scale = Math.min(1, MAX_LISTING_PHOTO_DIMENSION / Math.max(bitmap.width, bitmap.height));

  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.85),
  );
  if (!blob) throw new Error(`Couldn’t optimise "${file.name}".`);
  return new File([blob], file.name.replace(/\.\w+$/, ".jpg"), { type: "image/jpeg" });
}
