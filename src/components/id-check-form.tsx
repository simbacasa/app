"use client";

import { trackLaunchEvent } from "@/lib/launch-analytics";

import { applicationSavedKey } from "@/components/v6/application-transmission";
import { IdPhotoPrivacy } from "@/components/id-photo-privacy";
import { WindowTitleBar } from "@/components/v6/window-title-bar";
import { RetroError } from "@/components/v6/retro-error";
import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { BackChevron, BackLink, backLinkClass } from "@/components/v6/back-link";

/** Big enough to read an ID card, small enough to upload quickly on a phone. */
const MAX_SIDE = 1600;
const MIN_ID_LONG_SIDE = 960;
const MIN_ID_SHORT_SIDE = 540;

type Slot = "doc" | "selfie";
type SelectedPhoto = { file: File; preview: string; key?: string };

const steps = {
  doc: {
    title: "Add a photo of your ID.",
    hint: "Use the side of your ID or passport with your name, birth date and photo. You can black out the ID number.",
    camera: "environment",
  },
  selfie: {
    title: "Take a selfie.",
    hint: "Take a clear, well-lit photo of your face so our team can compare it with your ID.",
    camera: "user",
  },
} as const;

export function IdCheckForm({ backHref, next, de = false }: { backHref: string; next: string; de?: boolean }) {
  const router = useRouter();
  const heading = useRef<HTMLHeadingElement>(null);
  const inputId = useId();
  const privacyDialog = useRef<HTMLDialogElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const camera = useRef<MediaStream | null>(null);
  const cameraRequest = useRef(0);
  const previewUrls = useRef<Partial<Record<Slot, string>>>({});
  const [cameraState, setCameraState] = useState<"opening" | "ready" | null>(null);
  const [slot, setSlot] = useState<Slot>("doc");
  const [photos, setPhotos] = useState<Partial<Record<Slot, SelectedPhoto>>>({});
  const [idReadable, setIdReadable] = useState(false);
  const [busy, setBusy] = useState<"prepare" | "send" | "sent" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const step = steps[slot];
  const photo = photos[slot];

  useEffect(() => {
    const urls = previewUrls.current;
    return () => {
      Object.values(urls).forEach((url) => URL.revokeObjectURL(url));
      cameraRequest.current += 1;
      camera.current?.getTracks().forEach((track) => track.stop());
      camera.current = null;
    };
  }, []);

  function closeCamera() {
    cameraRequest.current += 1;
    camera.current?.getTracks().forEach((track) => track.stop());
    camera.current = null;
    if (video.current) video.current.srcObject = null;
    setCameraState(null);
  }

  async function openCamera(target: Slot) {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("Live capture is unavailable here. Open SimbaCasa in a browser with camera access.");
      return;
    }
    const request = ++cameraRequest.current;
    setCameraState("opening");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: steps[target].camera, width: { ideal: 1920 }, height: { ideal: 1080 } } });
      if (request !== cameraRequest.current || !video.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      camera.current = stream;
      video.current.srcObject = stream;
      await video.current.play();
      if (request === cameraRequest.current) setCameraState("ready");
    } catch (error) {
      if (request !== cameraRequest.current) return;
      closeCamera();
      setError(error instanceof DOMException && error.name === "NotAllowedError"
        ? "Allow camera access in your browser to take a photo, then try again."
        : "We couldn’t open your camera. Check that it’s available, then try again.");
    }
  }

  async function capturePhoto() {
    const frame = video.current;
    if (!frame?.videoWidth || !frame.videoHeight) {
      setError("Give the camera a moment, then try again.");
      return;
    }
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, MAX_SIDE / Math.max(frame.videoWidth, frame.videoHeight));
    canvas.width = Math.round(frame.videoWidth * scale);
    canvas.height = Math.round(frame.videoHeight * scale);
    const context = canvas.getContext("2d");
    if (!context) {
      setError("We couldn’t capture the photo. Try again.");
      return;
    }
    context.drawImage(frame, 0, 0, canvas.width, canvas.height);
    const request = cameraRequest.current;
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
    if (request !== cameraRequest.current) return;
    if (!blob) {
      setError("We couldn’t capture the photo. Try again.");
      return;
    }
    closeCamera();
    await pick(new File([blob], slot === "doc" ? "id.jpg" : "selfie.jpg", { type: "image/jpeg" }));
  }

  function showStep(next: Slot) {
    closeCamera();
    setError(null);
    setSlot(next);
    requestAnimationFrame(() => heading.current?.focus());
  }

  async function pick(file: File | undefined) {
    if (!file || busy) return;
    setError(null);
    setBusy("prepare");
    try {
      const prepared = await shrink(file, slot === "doc");
      if (slot === "doc") setIdReadable(false);
      const previousPreview = previewUrls.current[slot];
      if (previousPreview) URL.revokeObjectURL(previousPreview);
      const preview = URL.createObjectURL(prepared);
      previewUrls.current[slot] = preview;
      setPhotos((previous) => ({ ...previous, [slot]: { file: prepared, preview } }));
    } catch (error) {
      setError(error instanceof Error ? error.message : "We couldn’t use that photo.");
    } finally {
      setBusy(null);
    }
  }

  async function upload(slot: Slot, photo: SelectedPhoto) {
    if (photo.key) return photo.key;

    const sign = await fetch("/api/photos/upload-url", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contentType: photo.file.type, purpose: "id-check" }),
    });
    const signed = await sign.json() as { uploadUrl?: string; key?: string; error?: string };
    if (!sign.ok || !signed.uploadUrl || !signed.key) {
      throw new Error(signed.error ?? "We couldn’t start the upload.");
    }
    const put = await fetch(signed.uploadUrl, {
      method: "PUT", body: photo.file, headers: { "Content-Type": photo.file.type },
    });
    if (!put.ok) throw new Error("We couldn’t upload the photo.");
    const key = signed.key;
    setPhotos((previous) => ({ ...previous, [slot]: { ...photo, key } }));
    return key;
  }

  async function send() {
    if (!photos.doc || !photos.selfie || busy) return;
    setBusy("send");
    setError(null);
    try {
      const docKey = await upload("doc", photos.doc);
      const selfieKey = await upload("selfie", photos.selfie);
      const response = await fetch("/api/id-check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ docKey, selfieKey, next }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.error ?? "We couldn’t send your photos. Try again.");
      }
      try { sessionStorage.setItem(applicationSavedKey, String(Date.now())); } catch { /* The confirmation still works. */ }
      setBusy("sent");
      trackLaunchEvent("application_submitted");
      router.refresh();
    } catch (error) {
      setError(de ? "Wir konnten deine Fotos nicht senden. Bitte versuche es erneut." : error instanceof Error ? error.message : "We couldn’t send your photos. Try again.");
      setBusy(null);
    }
  }

  const fileLabelClass = "btn btn-secondary cursor-pointer peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-petrol peer-disabled:pointer-events-none peer-disabled:opacity-60";

  return (
    <section className="card space-y-4 p-5" data-unsaved={(busy !== "sent" && Boolean(photos.doc || photos.selfie)) || undefined}
             aria-labelledby={`${inputId}-heading`}>

      <div>
        <h2 className="v6-h2" id={`${inputId}-heading`} ref={heading} tabIndex={-1}>{de ? (slot === "doc" ? "Fotografiere deinen Ausweis." : "Mach ein Selfie.") : step.title}</h2>
        <p className="mt-2 text-sm text-ink-muted">{de ? (slot === "doc" ? "Wir brauchen die Seite mit deinem Namen, Geburtsdatum und Foto. Die Ausweisnummer kannst du schwärzen." : "Mach ein scharfes, gut beleuchtetes Foto von deinem Gesicht.") : step.hint}</p>
      </div>
      {photo && cameraState === null && (
        <div className="space-y-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photo.preview} alt={de ? (slot === "doc" ? "Ausgewähltes Ausweisfoto" : "Ausgewähltes Selfie") : (slot === "doc" ? "Selected ID photo" : "Selected selfie")}
               className={slot === "doc" ? "max-h-96 w-full border border-line object-contain" : "max-h-48 w-full border border-line object-contain"} />
          {slot === "doc" && (
            <label className="flex min-h-11 items-center gap-3 text-sm">
              <input type="checkbox" className="size-4 shrink-0 accent-petrol" checked={idReadable}
                     onChange={(event) => setIdReadable(event.target.checked)} />
              {de ? "Mein Name, mein Geburtsdatum, mein Foto und alle vier Ecken sind sichtbar." : "My name, birth date, photo and all four corners of my ID are visible."}
            </label>
          )}
        </div>
      )}
      <div className="relative w-fit max-w-full" hidden={cameraState === null}>
        <video ref={video} aria-label={de ? "Kameravorschau" : "Live camera preview"} autoPlay muted playsInline
               className="block h-auto max-h-80 w-auto max-w-full border border-line bg-ink" />
        {slot === "doc" && cameraState === "ready" && (
          <span aria-hidden="true" className="pointer-events-none absolute inset-[8%] border-2 border-white shadow-[0_0_0_1px_#0008]" />
        )}
      </div>
      {slot === "doc" && cameraState === "ready" && (
        <p className="text-sm text-ink-muted">{de ? "Halte den Ausweis in den Rahmen. Alle vier Ecken sollen sichtbar sein. Vermeide Spiegelungen und warte, bis der Text scharf ist." : "Bring your ID close enough to fill the guide. Keep all four corners visible and avoid glare. Hold still until the text is sharp."}</p>
      )}
      <div className="flex flex-wrap gap-2">
        {cameraState === null ? (
          <>
            <button type="button" className="btn btn-secondary" disabled={busy !== null}
                    onClick={() => void openCamera(slot)}>
              {de ? (slot === "doc" ? (photo ? "Ausweis erneut fotografieren" : "Ausweis fotografieren") : (photo ? "Neues Selfie machen" : "Selfie machen")) : (slot === "doc" ? (photo ? "Retake photo" : "Take a photo") : (photo ? "Retake selfie" : "Take a selfie"))}
            </button>
            {slot === "doc" && (
              <div>
                <input id={`${inputId}-upload`} className="peer sr-only" type="file"
                       accept="image/*" disabled={busy !== null}
                       onChange={(event) => { void pick(event.target.files?.[0]); event.target.value = ""; }} />
                <label htmlFor={`${inputId}-upload`} className={fileLabelClass}>{de ? (photo ? "Anderes Foto wählen" : "Foto hochladen") : (photo ? "Choose another photo" : "Upload a photo")}</label>
              </div>
            )}
          </>
        ) : (
          <>
            <button type="button" className="btn btn-primary" disabled={cameraState !== "ready"} onClick={capturePhoto}>
              {de ? (cameraState === "opening" ? "Kamera wird geöffnet…" : "Foto aufnehmen") : (cameraState === "opening" ? "Opening camera…" : "Take photo")}
            </button>
            <button type="button" className="btn btn-secondary" onClick={closeCamera}>{de ? "Abbrechen" : "Cancel"}</button>
          </>
        )}
      </div>
      {busy === "prepare" ? (
        <p className="text-xs text-ink-muted" role="status">{de ? "Dein Foto wird vorbereitet…" : "Preparing your photo…"}</p>
      ) : null}
      <button type="button" className="v6-link inline-flex min-h-11 items-center text-sm" aria-haspopup="dialog"
              onClick={() => {
                if (cameraState !== null) closeCamera();
                privacyDialog.current?.showModal();
              }}>
        {de ? "So gehen wir mit deinen Fotos und deinem Ausweis um" : "How we handle your photos / ID"}
      </button>
      <dialog ref={privacyDialog} aria-labelledby={`${inputId}-privacy`}
              className="fixed inset-0 m-auto max-h-[85dvh] w-[calc(100%-2rem)] max-w-lg overflow-hidden border border-petrol bg-background text-ink shadow-[3px_3px_0_var(--color-line-strong)] backdrop:bg-ink/40">
        <div className="flex max-h-[calc(85dvh-2px)] flex-col">
          <div className="shrink-0">
            <WindowTitleBar label={<span id={`${inputId}-privacy`}>{de ? "So gehen wir mit deinen Fotos und deinem Ausweis um" : "How we handle your photos / ID"}</span>} />
          </div>
          <div className="min-h-0 space-y-3 overflow-y-auto overscroll-contain px-5 py-5 text-sm leading-relaxed text-ink-muted">
            <IdPhotoPrivacy de={de} />
          </div>
          <div className="shrink-0 border-t border-line px-5 py-3">
            <button type="button" className="btn btn-secondary gap-1" onClick={() => privacyDialog.current?.close()}>
              <BackChevron />
              {de ? "Zurück" : "Back"}
            </button>
          </div>
        </div>
      </dialog>
      {error && <RetroError>{error}</RetroError>}
      <div className="flex flex-wrap justify-between gap-2">
        {slot === "selfie" ? (
          <button type="button" className={backLinkClass} disabled={busy !== null} onClick={() => showStep("doc")}>
            <BackChevron />
            {de ? "Zurück" : "Back"}
          </button>
        ) : <BackLink href={backHref} />}
        {slot === "doc" ? (
          <button type="button" className="btn btn-primary ml-auto" disabled={!photo || !idReadable || busy !== null || cameraState !== null}
                  onClick={() => {
                    showStep("selfie");
                    if (!photos.selfie) void openCamera("selfie");
                  }}>{de ? "Weiter zum Selfie" : "Continue to selfie"}</button>
        ) : (
          <button type="button" className="btn btn-primary ml-auto" disabled={!photos.doc || !photos.selfie || busy !== null || cameraState !== null}
                  onClick={send}>{busy === "send" || busy === "sent" ? (de ? "Wird gesendet…" : "Sending…") : (de ? "Bewerbung senden" : "Submit application")}</button>
        )}
      </div>
    </section>
  );
}

/** Downscale and re-encode as JPEG (also drops the photo's location metadata). */
async function shrink(file: File, checkIdResolution: boolean): Promise<File> {
  const bitmap = await createImageBitmap(file);
  if (checkIdResolution && (
    Math.max(bitmap.width, bitmap.height) < MIN_ID_LONG_SIDE ||
    Math.min(bitmap.width, bitmap.height) < MIN_ID_SHORT_SIDE
  )) {
    bitmap.close();
    throw new Error("This photo is too small to read clearly. Retake it with your ID filling the guide, or upload a higher-resolution photo.");
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.88));
  if (!blob) throw new Error("Couldn't read that image.");
  return new File([blob], "photo.jpg", { type: "image/jpeg" });
}
