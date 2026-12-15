"use client";

import { useEffect, useState } from "react";
import { RetroDialog } from "./v6/retro-dialog";
import { MAX_ORIGINAL_PHOTO_BYTES } from "@/lib/photos";
import { Avatar } from "./avatar";
import { lionAvatarId, lionAvatarIds, lionAvatarLabels, lionAvatarsEnabled, lionAvatarUrl, type ProfilePortraitChange } from "@/lib/lion-avatars";

/** Profile photos are shown small: a 512px square is plenty. */
const AVATAR_SIZE = 512;

export function AvatarPicker({
  name, initialImage, onChange, onPhoto, onError, onUploading, de = false,
}: {
  name: string | null;
  de?: boolean;
  initialImage: string | null;
  onPhoto: (file: File | null) => void;
  onChange: (choice: ProfilePortraitChange) => void;
  onError: (message: string | null) => void;
  onUploading?: (uploading: boolean) => void;
}) {
  const [preview, setPreview] = useState<string | null>(initialImage);
  const [uploading, setUploading] = useState(false);
  const [source, setSource] = useState<ImageBitmap | null>(null);
  const showLions = lionAvatarsEnabled();
  const caption = de ? "Oder wähle deinen kleinen Löwen." : "Or choose your little lion.";
  const selected = lionAvatarId(preview) ?? (preview ? undefined : "classic");
  const isPhoto = Boolean(preview && !lionAvatarId(preview));

  useEffect(() => () => {
    if (preview?.startsWith("blob:")) URL.revokeObjectURL(preview);
  }, [preview]);

  useEffect(() => () => source?.close(), [source]);

  function busy(value: boolean) {
    setUploading(value);
    onUploading?.(value);
  }

  async function openCrop(input: () => Promise<Blob>) {
    onError(null);
    busy(true);
    try {
      const file = await input();
      if (file.size > MAX_ORIGINAL_PHOTO_BYTES) throw new Error();
      setSource(await createImageBitmap(file, { imageOrientation: "from-image" }));
    } catch {
      onError(de ? "Dieses Foto konnte nicht geöffnet werden." : "Couldn't open that photo.");
    } finally {
      busy(false);
    }
  }

  function closeCrop() {
    setSource(null);
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <Avatar name={name} image={preview} size={72} />
        <div className="flex flex-wrap gap-2">
          <label className="btn btn-secondary relative cursor-pointer focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-petrol">
            <input suppressHydrationWarning type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={uploading}
                   onChange={(e) => { const file = e.target.files?.[0]; if (file) void openCrop(async () => file); e.target.value = ""; }} />
            {uploading ? (de ? "Wird geöffnet…" : "Opening…")
              : showLions ? (de ? "Foto hochladen" : "Upload a photo")
              : isPhoto ? "Replace photo" : "Add a photo"}
          </label>
          {isPhoto && <button type="button" className="btn btn-secondary" disabled={uploading} onClick={() => {
            if (preview) void openCrop(async () => {
              const response = await fetch(preview);
              if (!response.ok) throw new Error();
              return response.blob();
            });
          }}>{de ? "Ausschnitt anpassen" : "Adjust crop"}</button>}
          {!showLions && isPhoto && (
            <button type="button" onClick={() => { setPreview(null); onPhoto(null); onChange({ avatarKey: null }); }}
              className="btn btn-secondary" disabled={uploading}>Remove</button>
          )}
        </div>
      </div>
      {showLions && (
        <div className="space-y-2">
          <p className="text-sm text-ink-muted">{caption}</p>
          <div role="group" aria-label={caption} className="grid grid-cols-4 gap-1.5 sm:grid-cols-7">
            {lionAvatarIds.map(id => (
              <button key={id} type="button"
                disabled={uploading} aria-label={lionAvatarLabels[id]} title={lionAvatarLabels[id]}
                aria-pressed={id === selected}
                className="grid min-h-11 min-w-11 place-items-center border border-line bg-paper p-1 hover:border-petrol focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-petrol aria-pressed:border-petrol aria-pressed:bg-petrol-tint aria-pressed:shadow-[inset_0_0_0_1px_var(--color-petrol)]"
                onClick={() => {
                  onError(null);
                  onPhoto(null);
                  setPreview(lionAvatarUrl(id));
                  onChange({ avatarId: id });
                }}>
                <span className="block aspect-square w-full max-w-12"><Avatar name={name} image={lionAvatarUrl(id)} size="fill" /></span>
              </button>
            ))}
          </div>
        </div>
      )}
      {source && <PortraitCrop bitmap={source} de={de} onClose={closeCrop} onConfirm={file => {
        setPreview(URL.createObjectURL(file));
        onPhoto(file);
        closeCrop();
      }} />}
    </div>
  );
}

function PortraitCrop({ bitmap, de, onClose, onConfirm }: {
  bitmap: ImageBitmap;
  de: boolean;
  onClose: () => void;
  onConfirm: (file: File) => void;
}) {
  const [zoom, setZoom] = useState(1);
  const [x, setX] = useState(50);
  const [y, setY] = useState(50);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
  const side = Math.min(bitmap.width, bitmap.height) / zoom;
  useEffect(() => {
    const context = canvas?.getContext("2d");
    if (!context) return;
    context.fillStyle = "#FAF6EF";
    context.fillRect(0, 0, AVATAR_SIZE, AVATAR_SIZE);
    context.drawImage(bitmap, (bitmap.width - side) * x / 100, (bitmap.height - side) * y / 100, side, side, 0, 0, AVATAR_SIZE, AVATAR_SIZE);
  }, [bitmap, canvas, side, x, y]);

  function confirm() {
    if (!canvas || saving) return;
    setSaving(true);
    canvas.toBlob(blob => {
      if (blob) onConfirm(new File([blob], "avatar.jpg", { type: blob.type }));
      else { setSaving(false); setError(true); }
    }, "image/jpeg", .85);
  }

  return <RetroDialog title={de ? "Profilfoto zuschneiden" : "Crop your profile photo"} onClose={onClose} busy={saving}
    footer={<div className="flex flex-wrap justify-between gap-2">
      <button type="button" className="btn btn-secondary" disabled={saving} onClick={onClose}>{de ? "Abbrechen" : "Cancel"}</button>
      <button type="button" className="btn btn-primary" disabled={saving} onClick={confirm}>{de ? "Ausschnitt übernehmen" : "Use this crop"}</button>
    </div>}>
    <canvas ref={setCanvas} width={AVATAR_SIZE} height={AVATAR_SIZE} role="img"
      aria-label={de ? "Quadratische Fotovorschau" : "Square photo preview"}
      className="mx-auto block aspect-square w-full max-w-[min(16rem,35dvh)] border border-petrol" />
    <p className="my-2 text-sm text-ink-muted">{de ? "Empfohlen: mindestens 512 × 512 Pixel." : "Recommended source size: at least 512 × 512 pixels."}</p>
    <div className="grid gap-1">
      <label className="flex min-h-9 items-center justify-between gap-3">Zoom <input type="range" min="1" max="3" step=".05" value={zoom} onChange={event => setZoom(Number(event.target.value))} /></label>
      <label className="flex min-h-9 items-center justify-between gap-3">{de ? "Horizontal verschieben" : "Move horizontally"} <input type="range" value={x} disabled={bitmap.width === side} onChange={event => setX(Number(event.target.value))} /></label>
      <label className="flex min-h-9 items-center justify-between gap-3">{de ? "Vertikal verschieben" : "Move vertically"} <input type="range" value={y} disabled={bitmap.height === side} onChange={event => setY(Number(event.target.value))} /></label>
    </div>
    {error && <p role="alert">{de ? "Der Ausschnitt konnte nicht erstellt werden." : "Couldn't create that crop."}</p>}
  </RetroDialog>;
}
