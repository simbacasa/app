"use client";

import { useEffect, useId, useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { OFFER_PHOTO_REQUIRED } from "@/lib/photos";
import { retainedPhotoFramings, type CoverFraming, type PhotoFramings } from "@/lib/property-details";
import { IllustratedHomeOffer } from "./illustrated-home-offer";
import { PhotoUploader } from "./photo-uploader";
import { UnsavedChanges } from "./unsaved-changes";
import { RetroDialog } from "./v6/retro-dialog";
import { RetroError } from "./v6/retro-error";

export function OfferPhotoEditor({ id, photoKeys, framing, framings, city, country, keepPhoto, children }: {
  id: number; photoKeys: string[]; framing?: CoverFraming | null; framings?: PhotoFramings; city?: string; country?: string; keepPhoto: boolean; children?: ReactNode;
}) {
  const router = useRouter();
  const formId = useId();
  const [draft, setDraft] = useState<{ keys: string[]; framing: CoverFraming | null; framings: PhotoFramings } | null>(null);
  const [original, setOriginal] = useState<{ keys: string[]; framing: CoverFraming | null; framings: PhotoFramings } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const title = photoKeys.length ? "Edit photos" : "Add photos";
  const changed = JSON.stringify(draft) !== JSON.stringify(original);

  useEffect(() => {
    if (!draft || (!changed && !uploading)) return;
    function protect(event: BeforeUnloadEvent) { event.preventDefault(); }
    window.addEventListener("beforeunload", protect);
    return () => window.removeEventListener("beforeunload", protect);
  }, [draft, changed, uploading]);

  function close() {
    if (uploading || saving) return;
    if (changed) setConfirm(true);
    else setDraft(null);
  }

  async function save(event?: FormEvent) {
    event?.preventDefault();
    if (!draft || saving || uploading) return;
    setConfirm(false);
    if (keepPhoto && draft.keys.length === 0) { setError(OFFER_PHOTO_REQUIRED); return; }
    setError(null);
    setSaving(true);
    try {
      const response = await fetch(`/api/listings/${id}/photos`, {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ original, next: draft }),
      });
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error);
      }
      setDraft(null);
      router.refresh();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Couldn’t save the photos. Try again.");
    } finally {
      setSaving(false);
    }
  }

  const actions = <>
    <button type="button" className="btn btn-secondary" disabled={saving || uploading} onClick={close}>Cancel</button>
    <button type="submit" form={formId} className="btn btn-primary"
      disabled={saving || uploading || !changed || (keepPhoto && draft?.keys.length === 0)}>Save photos</button>
  </>;

  return <>
    <div className={children ? "relative min-w-0" : undefined}>
      {children}
      <button type="button" className={children ? "v6-link action-text min-h-11 text-left text-sm after:absolute after:inset-0" : "v6-link action-text inline-flex min-h-11 items-center text-sm"}
        onClick={() => {
          const selection = { keys: photoKeys, framing: framing ?? null, framings: retainedPhotoFramings(photoKeys, framings, framing) };
          setOriginal(selection);
          setError(null);
          setDraft(selection);
        }}>{title}</button>
    </div>
    {draft && <RetroDialog title={title} writing lockScroll wide seafoam busy={saving || uploading} onClose={close}
      compactFooter footerClassName="sm:hidden"
      footer={<div className="flex flex-wrap justify-end gap-2">{actions}</div>}>
      <form id={formId} className="space-y-4" onSubmit={save} aria-busy={saving || uploading}>
        {keepPhoto && <p className="text-sm text-ink-muted">Keep at least one photo of your home. Use Replace photo to change the last one.</p>}
        <PhotoUploader keepPhoto={keepPhoto} keys={draft.keys} framing={draft.framing} framings={draft.framings} onBusyChange={setUploading}
          onChange={(keys, framing, framings) => setDraft({ keys, framing, framings })} />
        {draft.keys.length === 0 && <div className="max-w-40"><IllustratedHomeOffer city={city} country={country} compact /></div>}
        {error && <RetroError title="Couldn’t save photos">{error}</RetroError>}
        <div className="hidden flex-wrap justify-end gap-2 sm:flex">{actions}</div>
      </form>
    </RetroDialog>}
    {confirm && <UnsavedChanges kind="post" onKeep={() => setConfirm(false)}
      onDiscard={() => { setConfirm(false); setDraft(null); }} onSave={() => void save()} />}
  </>;
}
