"use client";

import { PixelIcon } from "@/components/brand/v2/analog";
import { decodePhoto, PHOTO_ACCEPT } from "@/lib/decode-photo";
import { Notification } from "@/components/v6/notification";
import { RetroError } from "@/components/v6/retro-error";
import { useSearchParams } from "next/navigation";
import { coverPosition, reorderGallery, retainedPhotoFramings, type CoverFraming, type PhotoFramings } from "@/lib/property-details";
import { useEffect, useRef, useState } from "react";
import styles from "./photo-uploader.module.css";
import { CoverFramingEditor } from "./cover-framing-editor";
import { MAX_PHOTOS_PER_LISTING, MAX_PHOTO_BYTES, MAX_ORIGINAL_PHOTO_BYTES, MAX_LISTING_PHOTO_DIMENSION, OFFER_PHOTO_REQUIRED, photoUrl } from "@/lib/photos";

/**
 * Photos go straight from the browser to R2 via a presigned URL, so the image
 * bytes never pass through the Worker. Large images are downscaled here first:
 * a 12 MP phone photo is pointless on a listing card and would blow the 5 MB cap.
 */
export function PhotoUploader({
  keys, keepPhoto = false, showPublishingRequirement = false,
  onChange, onBusyChange, onUploadFailure, framing, framings,
}: {
  keys: string[];
  keepPhoto?: boolean;
  showPublishingRequirement?: boolean;
  framing?: CoverFraming | null;
  framings?: PhotoFramings;
  onChange: (keys: string[], framing: CoverFraming | null, framings: PhotoFramings) => void;
  onBusyChange: (busy: boolean) => void;
  onUploadFailure?: (failed: boolean) => void;
}) {
  const de = useSearchParams()?.get("lang") === "de";
  const [framingOpen, setFramingOpen] = useState(false);
  const inFlight = useRef(false);
  const dragged = useRef<number | null>(null);
  const [orderStatus, setOrderStatus] = useState("");
  const [dragTarget, setDragTarget] = useState<number | null>(null);
  const touchDrag = useRef<{ x: number; y: number; frame: number; scroll: HTMLElement } | null>(null);
  const grid = useRef<HTMLDivElement>(null);
  const uploader = useRef<HTMLDivElement>(null);
  const gallery = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const [fileHover, setFileHover] = useState(false);
  const [progress, setProgress] = useState("");
  const [failed, setFailed] = useState<{ files: File[]; replacing?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previews, setPreviews] = useState<Record<string, string>>({});

  const previewUrls = useRef(new Set<string>());
  useEffect(() => {
    const urls = previewUrls.current;
    return () => { for (const url of urls) URL.revokeObjectURL(url); };
  }, []);

  useEffect(() => {
    function preventFileNavigation(event: DragEvent) {
      if (event.dataTransfer?.types.includes("Files") && uploader.current?.getClientRects().length) {
        event.preventDefault();
      }
    }
    window.addEventListener("dragover", preventFileNavigation);
    window.addEventListener("drop", preventFileNavigation);
    return () => {
      window.removeEventListener("dragover", preventFileNavigation);
      window.removeEventListener("drop", preventFileNavigation);
    };
  }, []);

  useEffect(() => () => {
    if (touchDrag.current) cancelAnimationFrame(touchDrag.current.frame);
  }, []);

  const canAdd = !busy && keys.length < MAX_PHOTOS_PER_LISTING;

  function updateOrder(next: string[]) {
    const retained = retainedPhotoFramings(next, retainedPhotoFramings(keys, framings, framing));
    onChange(next, retained[next[0]] ?? null, retained);
  }

  async function addFiles(files: FileList | File[] | null, replacing?: string) {
    if (!files?.length || inFlight.current) return;
    setError(null);

    const room = replacing ? 1 : MAX_PHOTOS_PER_LISTING - keys.length;
    if (room <= 0) {
      setError(`That's the limit of ${MAX_PHOTOS_PER_LISTING} photos.`);
      return;
    }

    inFlight.current = true;
    setBusy(true);
    onBusyChange(true);
    setFailed(null);
    if (files.length > room) setError(`Only ${room} more photographs can be added.`);
    const unsuccessful: File[] = [];
    const added: string[] = [];
    const newPreviews: Record<string, string> = {};

    const batch = Array.from(files).slice(0, room);
    for (const [index, file] of batch.entries()) {
      try {
        setProgress(`Preparing ${file.name}…`);
        if (file.size > MAX_ORIGINAL_PHOTO_BYTES) throw new Error(`"${file.name}" is over 20 MB.`);
        const resized = await downscale(file);
        setProgress(`Uploading ${index + 1} of ${batch.length}: ${file.name}…`);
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

        await uploadPhoto(uploadUrl, resized, percent => {
          setProgress(`Uploading ${index + 1} of ${batch.length}: ${percent}%`);
        });

        added.push(key);
        newPreviews[key] = URL.createObjectURL(resized);
        previewUrls.current.add(newPreviews[key]);
      } catch (failure) {
        unsuccessful.push(file);
        setError(failure instanceof Error ? failure.message : `Couldn’t upload "${file.name}".`);
      }
    }

    setPreviews((p) => ({ ...p, ...newPreviews }));
    if (added.length) updateOrder(replacing ? keys.map(key => key === replacing ? added[0] : key) : [...keys, ...added]);
    setFailed(unsuccessful.length ? { files: unsuccessful, replacing } : null);
    onUploadFailure?.(unsuccessful.length > 0);
    setProgress("");
    inFlight.current = false;
    setBusy(false);
    onBusyChange(false);
  }

  function move(from: number, to: number) {
    if (busy) return;
    const reordered = reorderGallery(keys, from, to);
    if (reordered !== keys) {
      updateOrder(reordered);
      setOrderStatus(de ? `Foto an Position ${to + 1} verschoben.` : `Photo moved to position ${to + 1}.`);
    }
  }

  function finishDrag() {
    if (touchDrag.current) cancelAnimationFrame(touchDrag.current.frame);
    touchDrag.current = null;
    dragged.current = null;
    setDragTarget(null);
  }

  function touchTarget(x: number, y: number) {
    const card = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-photo-index]");
    if (!card || !grid.current?.contains(card)) return null;
    const index = Number(card.dataset.photoIndex);
    return index > 0 && index !== dragged.current ? index : null;
  }

  function scrollDuringDrag() {
    const pointer = touchDrag.current;
    if (!pointer) return;
    const { top, bottom } = pointer.scroll.getBoundingClientRect();
    const edge = 48;
    if (pointer.y < top + edge) pointer.scroll.scrollTop -= 8;
    if (pointer.y > bottom - edge) pointer.scroll.scrollTop += 8;
    setDragTarget(touchTarget(pointer.x, pointer.y));
    pointer.frame = requestAnimationFrame(scrollDuringDrag);
  }

  return (
    <div ref={uploader}>
      <span className="sr-only" role="status">{orderStatus}</span>
      <p className="mb-2 text-sm text-petrol">{de ? "Wähle ein paar Fotos, die einen Eindruck von deinem Zuhause vermitteln. Querformat eignet sich am besten." : "Choose a few photographs that give people a feeling for your space. Landscape photographs work best."}</p>
      {showPublishingRequirement && <p id="publishing-photo-requirement" tabIndex={-1} className="mb-2 text-sm text-ink-muted">
        {de ? "Füge vor dem Veröffentlichen mindestens ein Foto deines Zuhauses hinzu." : OFFER_PHOTO_REQUIRED}
      </p>}
      <p className="mb-2 text-xs text-ink-muted">{de ? "Empfohlen: Querformat in 3:2 oder 4:3. Hochformat und quadratische Fotos sind auch möglich." : "Landscape in 3:2 or 4:3 works best. Portrait and square photographs are welcome too."}</p>
      {keys.length > 0 && <p className="retro text-lg text-petrol" aria-live="polite">
        {String(keys.length).padStart(2, "0")} / {MAX_PHOTOS_PER_LISTING} photographs
      </p>}
      {keys.length > 0 && (
        <div ref={grid} className={styles.grid}>
          {keys.map((key, i) => (
            <div key={key} data-photo-index={i} data-reorder-target={dragTarget === i} draggable={!busy && i > 0} onDragStart={event => { dragged.current = i; event.dataTransfer.setData("text/plain", key); event.dataTransfer.effectAllowed = "move"; }}
              onDragEnd={finishDrag}
              onDragOver={event => {
                if (dragged.current === null || event.dataTransfer.types.includes("Files")) return;
                setDragTarget(i > 0 && i !== dragged.current ? i : null);
                if (i > 0) event.preventDefault();
              }}
              onDrop={(event) => {
                if (dragged.current === null || event.dataTransfer.types.includes("Files")) return;
                event.preventDefault();
                move(dragged.current, i);
                finishDrag();
              }} className="relative min-w-0 border border-line bg-paper p-1">
              <div className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {/* Just uploaded: the local preview. Already saved: the stored photo. */}
                <img src={previews[key] ?? photoUrl(key, 400)} alt="" draggable={false} style={i === 0 ? { objectPosition: coverPosition(framing) } : undefined} className="block aspect-[4/3] w-full object-cover bg-paper" />
                {i === 0 && (
                  <span className="absolute bottom-0 left-0 bg-paper px-1 text-xs text-ink">
                    Cover photo
                  </span>
                )}
              </div>
              <button
                type="button" disabled={busy || (keepPhoto && keys.length === 1)}
                onClick={() => updateOrder(keys.filter((k) => k !== key))}
                className="absolute right-1 top-1 size-11 border border-line bg-paper text-ink"
                aria-label="Remove photo"
              >
                <PixelIcon name="close" size={14} className="mx-auto" />
              </button>
              <div className="flex flex-wrap justify-between text-xs text-petrol">
                {i > 0 && keys.length > 2 && <button type="button" className={styles.touchReorder}
                  disabled={busy} aria-label={`Drag photo ${i + 1} to reorder`}
                  onPointerDown={event => {
                    if (event.pointerType === "mouse" || !event.isPrimary) return;
                    dragged.current = i;
                    event.currentTarget.setPointerCapture(event.pointerId);
                    const scroll = event.currentTarget.closest<HTMLElement>("[data-dialog-body]");
                    if (scroll) touchDrag.current = { x: event.clientX, y: event.clientY, scroll, frame: requestAnimationFrame(scrollDuringDrag) };
                  }}
                  onPointerMove={event => {
                    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
                    if (touchDrag.current) {
                      touchDrag.current.x = event.clientX;
                      touchDrag.current.y = event.clientY;
                    }
                    setDragTarget(touchTarget(event.clientX, event.clientY));
                  }}
                  onPointerUp={event => {
                    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
                    const target = touchTarget(event.clientX, event.clientY);
                    if (target !== null) move(i, target);
                    finishDrag();
                  }}
                  onLostPointerCapture={finishDrag}>
                  <PixelIcon name="arrow" size={14} aria-hidden="true" />
                </button>}
                {i === 0 ? <button type="button" className="inline-flex min-h-11 items-center gap-1 underline" disabled={busy} onClick={() => setFramingOpen(true)}>
                  <span aria-hidden="true" className="inline-block size-3 border-l-2 border-b-2 border-petrol before:block before:size-2 before:-translate-y-0.5 before:translate-x-1 before:border-r-2 before:border-t-2 before:border-petrol" />
                  {de ? "Ausschnitt anpassen" : "Adjust framing"}
                </button> : <button type="button" className="min-h-11 underline" disabled={busy} onClick={() => updateOrder([key, ...keys.filter(photo => photo !== key)])}>Make cover photo</button>}
                <button type="button" className="grid min-h-11 min-w-11 place-items-center" disabled={busy || i <= 1} onClick={() => move(i, i - 1)} aria-label={`Move photo ${i + 1} earlier`}><PixelIcon name="arrow" size={14} className="rotate-180" /></button>
                <button type="button" className="grid min-h-11 min-w-11 place-items-center" disabled={busy || i === 0 || i === keys.length - 1} onClick={() => move(i, i + 1)} aria-label={`Move photo ${i + 1} later`}><PixelIcon name="arrow" size={14} /></button>
                <label className="inline-flex min-h-11 cursor-pointer items-center underline focus-within:outline-2">
                  <input type="file" accept={PHOTO_ACCEPT} className="sr-only" aria-label={`Replace photo ${i + 1}`} disabled={busy}
                    onChange={event => { void addFiles(event.target.files, key); event.target.value = ""; }} />
                  Replace photo
                </label>
              </div>
            </div>
          ))}
        </div>
      )}

      {framingOpen && keys[0] && <CoverFramingEditor src={previews[keys[0]] ?? photoUrl(keys[0], 800)}
        framing={framing} de={de} onClose={() => setFramingOpen(false)} onSave={value => {
          onChange(keys, value, retainedPhotoFramings(keys, framings, value));
          setFramingOpen(false);
        }} />}

      <input ref={gallery} type="file" accept={PHOTO_ACCEPT} multiple hidden disabled={!canAdd}
        onChange={event => { void addFiles(event.target.files); event.target.value = ""; }} />
      <input ref={camera} type="file" accept="image/*" capture="environment" hidden disabled={!canAdd}
        onChange={event => { void addFiles(event.target.files); event.target.value = ""; }} />
      <div className={styles.dropzone} data-compact={keys.length > 0} data-file-hover={fileHover}
        onDragOver={event => {
          if (!event.dataTransfer.types.includes("Files")) return;
          event.preventDefault();
          const acceptsImages = canAdd && Array.from(event.dataTransfer.items).some(item =>
            item.kind === "file" && (!item.type || item.type.startsWith("image/")));
          event.dataTransfer.dropEffect = acceptsImages ? "copy" : "none";
          setFileHover(acceptsImages);
        }}
        onDragLeave={event => {
          if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setFileHover(false);
        }}
        onDrop={event => {
          if (!event.dataTransfer.types.includes("Files")) return;
          event.preventDefault();
          setFileHover(false);
          void addFiles(event.dataTransfer.files);
        }}>
        <PixelIcon name="photo" size={24} />
        <span>{de ? "Zieh deine Fotos hierher" : "Drag your photographs here"}</span>
        <span className="text-xs text-ink-muted">{de ? "oder" : "or"}</span>
        <button type="button" className="btn btn-primary" disabled={!canAdd} onClick={() => gallery.current?.click()}>
          {busy ? "Uploading…" : de ? "+ Fotos auswählen" : "+ Choose photographs"}
        </button>
      </div>
      <div className={styles.touchActions}>
        <button type="button" className="btn btn-primary" disabled={!canAdd} onClick={() => gallery.current?.click()}>
          {busy ? "Uploading…" : de ? "Fotos hinzufügen" : "Add photographs"}
        </button>
        <button type="button" className="btn btn-secondary" disabled={!canAdd} onClick={() => camera.current?.click()}>
          {de ? "Foto aufnehmen" : "Take a photograph"}
        </button>
      </div>
      {progress && <Notification icon="post" className="mt-2">{progress}</Notification>}
      {failed && <div className="mt-2 flex gap-3">
        <button type="button" className="v6-link min-h-11" onClick={() => void addFiles(failed.files, failed.replacing)}>Retry failed uploads</button>
        <button type="button" className="v6-link min-h-11" onClick={() => { setFailed(null); setError(null); onUploadFailure?.(false); }}>Dismiss</button>
      </div>}
      <p className="mt-2 text-xs text-ink-faint">
        {de ? `Bis zu ${MAX_PHOTOS_PER_LISTING} Fotos · je 20 MB` : `Up to ${MAX_PHOTOS_PER_LISTING} photographs · 20 MB each`}
      </p>
      {error && <RetroError className="mt-1.5">{error}</RetroError>}
    </div>
  );
}

/** Downscale to at most MAX_DIMENSION on the long edge, re-encoded as JPEG. */
async function downscale(file: File): Promise<File> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await decodePhoto(file);
  } catch {
    throw new Error(`Couldn’t read "${file.name}". Try a JPEG, PNG or WebP if your browser can’t open this format.`);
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


function uploadPhoto(url: string, file: File, progress: (percent: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const failed = () => reject(new Error(`Couldn’t upload "${file.name}". Check your connection and try again.`));
    const request = new XMLHttpRequest();
    request.open("PUT", url);
    request.timeout = 120_000;
    request.setRequestHeader("Content-Type", file.type);
    request.upload.onprogress = event => {
      if (event.lengthComputable) progress(Math.round(100 * event.loaded / event.total));
    };
    request.onload = () => request.status >= 200 && request.status < 300 ? resolve() : failed();
    request.onerror = failed;
    request.ontimeout = failed;
    request.onabort = failed;
    request.send(file);
  });
}
