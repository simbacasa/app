"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { PROFILE_ANSWER_MAX, profilePromptKeys, profilePrompts, profilePromptsDe, type ProfileAnswers } from "@/lib/profile-prompts";
import { lionAvatarId, lionAvatarUrl, type ProfilePortraitChange } from "@/lib/lion-avatars";
import { stickerColours, stickerPreferences, type StickerPreferences } from "@/lib/profile-sticker";
import { DISPLAY_NAME_MAX, displayNameError, displayNameLength } from "@/lib/display-name";
import { ProfileSticker } from "./profile-sticker";
import { AvatarPicker } from "./avatar-picker";
import { UnsavedChanges } from "./unsaved-changes";
import { RetroDialog } from "./v6/retro-dialog";
import { RetroError } from "./v6/retro-error";

export type EditableProfile = {
  name: string | null;
  bio: string | null;
  socialUrl: string | null;
  profileAnswers: ProfileAnswers;
  image: string | null;
  profileSticker?: StickerPreferences | null;
};

const tabs = ["Your sticker", "About you", "A few questions"] as const;

export function ProfileForm({ profile, onClose, de = false }: { profile: EditableProfile; onClose: () => void; de?: boolean }) {
  const router = useRouter();
  const id = useId();
  const form = useRef<HTMLFormElement>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  const saveLock = useRef(false);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [tab, setTab] = useState(0);
  const [name, setName] = useState(profile.name ?? "");
  const changedName = name.trim() !== (profile.name ?? "").trim();
  const invalidName = changedName ? displayNameError(name) : null;
  const [bio, setBio] = useState(profile.bio ?? "");
  const [socialUrl, setSocialUrl] = useState(profile.socialUrl ?? "");
  const [portrait, setPortrait] = useState<ProfilePortraitChange>();
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string>();
  const startingSticker = stickerPreferences(profile.profileSticker);
  const [sticker, setSticker] = useState(startingSticker);
  const changedSticker = sticker.colour !== startingSticker.colour;
  const previewImage = photo ? photoPreview : portrait?.avatarId ? lionAvatarUrl(portrait.avatarId)
    : portrait?.avatarKey === null ? null : profile.image;
  useEffect(() => {
    if (!photo) return;
    const url = URL.createObjectURL(photo);
    setPhotoPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);
  const [answers, setAnswers] = useState<ProfileAnswers>({});
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const changedAnswers = Object.fromEntries(profilePromptKeys.flatMap(key =>
    answers[key] !== undefined && answers[key] !== (profile.profileAnswers[key] ?? "") ? [[key, answers[key]]] : []));
  const dirty = changedSticker || Boolean(photo) || changedName || bio !== (profile.bio ?? "") || socialUrl !== (profile.socialUrl ?? "")
    || (portrait?.avatarId ? portrait.avatarId !== lionAvatarId(profile.image) : portrait?.avatarKey === null ? Boolean(profile.image) : Boolean(portrait?.avatarKey)) || Object.keys(changedAnswers).length > 0;
  const busy = saving || uploading;

  function close() {
    if (busy) return;
    if (confirming) setConfirming(false);
    else if (dirty) setConfirming(true);
    else onClose();
  }

  function navigateTabs(event: KeyboardEvent<HTMLButtonElement>) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const target = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : (tab + (event.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length;
    setTab(target);
    tabRefs.current[target]?.focus();
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || saveLock.current) return;
    if (invalidName) {
      setTab(0);
      setError(invalidName);
      requestAnimationFrame(() => nameInput.current?.focus());
      return;
    }
    saveLock.current = true;
    setSaving(true);
    setError(null);
    try {
      const details = JSON.stringify({ ...(changedName ? { name: name.trim() } : {}), bio, socialUrl, profileAnswers: changedAnswers, ...(changedSticker ? { profileSticker: sticker } : {}), ...(photo ? {} : portrait) });
      const body = photo ? new FormData() : null;
      body?.set("profile", details);
      if (body && photo) body.set("photo", photo);
      const response = await fetch("/api/profile", {
        method: "PUT",
        headers: body ? undefined : { "Content-Type": "application/json" },
        body: body ?? details,
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.error ?? "Couldn’t save your changes. Please try again.");
      }
      onClose();
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn’t save your changes. Please try again.");
    } finally {
      saveLock.current = false;
      setSaving(false);
    }
  }

  return <><RetroDialog title={de ? "Profil bearbeiten" : "Edit your profile"} lockScroll wide bodyHeight="clamp(14rem, 55dvh, 30rem)" onClose={close} busy={busy}
    subheader={<div role="tablist" aria-label="Profile sections" className="grid grid-cols-3 gap-1 sm:gap-2">
      {tabs.map((label, index) => <button key={label} type="button" role="tab"
        id={`${id}-tab-${index}`} aria-controls={`${id}-panel-${index}`} aria-selected={tab === index}
        tabIndex={tab === index ? 0 : -1} ref={element => { tabRefs.current[index] = element; }}
        className={`btn min-w-0 px-1 text-center leading-none ${tab === index ? "btn-primary" : "btn-secondary"}`}
        onClick={() => setTab(index)} onKeyDown={navigateTabs}>{label}</button>)}
    </div>}
    footer={<div className="flex flex-wrap justify-between gap-2">
      <button type="button" className="btn btn-secondary" disabled={busy} onClick={close}>{de ? "Abbrechen" : "Cancel"}</button>
      <button type="submit" form={id} className="btn btn-primary" disabled={busy}>
        {saving ? de ? "Wird gespeichert…" : "Saving…" : de ? "Änderungen speichern" : "Save changes"}
      </button>
    </div>}
  >
    <form ref={form} id={id} onSubmit={submit}>
      {error && <div className="mb-3"><RetroError>{error}</RetroError></div>}
      <fieldset disabled={saving}>
        <div role="tabpanel" id={`${id}-panel-0`} aria-labelledby={`${id}-tab-0`} hidden={tab !== 0}>
          <div className="grid gap-5 sm:grid-cols-[12rem_minmax(0,1fr)]">
            <figure className="grid justify-items-center gap-2 self-start text-center">
              <ProfileSticker className="max-w-48" name={name.trim() || "Your name"} image={previewImage} preferences={sticker} />
              <figcaption className="text-sm text-ink-muted">Your live sticker preview.</figcaption>
            </figure>
            <div className="space-y-4">
              <label className="block"><span className="label">Display name</span>
                <input ref={nameInput} className="field" value={name}
                  aria-describedby={`${id}-name-hint ${id}-name-count${invalidName ? ` ${id}-name-error` : ""}`}
                  aria-invalid={Boolean(invalidName)} onChange={e => setName(e.target.value)} />
                <span className="mt-1 flex justify-between gap-2 text-xs text-ink-muted">
                  <span id={`${id}-name-hint`}>First name or nickname.</span>
                  <span id={`${id}-name-count`}>{displayNameLength(name)}/{DISPLAY_NAME_MAX}</span>
                </span>
                {invalidName && <span id={`${id}-name-error`} className="mt-1 block text-sm text-petrol">{invalidName}</span>}
              </label>

              <fieldset>
                <legend className="label">Frame colour</legend>
                <div className="grid max-w-72 grid-cols-6 gap-1">
                  {(Object.keys(stickerColours) as (keyof typeof stickerColours)[]).map(colour => (
                    <button key={colour} type="button" aria-label={stickerColours[colour].label}
                      aria-pressed={sticker.colour === colour} title={stickerColours[colour].label}
                      onClick={() => setSticker({ colour, pattern: "plain" })}
                      className="group grid min-h-11 min-w-0 place-items-center outline-offset-2 focus-visible:outline-2 focus-visible:outline-petrol">
                      <span aria-hidden="true"
                        className="grid size-9 max-w-full place-items-center border border-petrol font-retro text-lg text-petrol shadow-[inset_1px_1px_#ffffff80] group-hover:outline group-hover:outline-offset-2 group-aria-pressed:outline-2 group-aria-pressed:outline-offset-2"
                        style={{ backgroundColor: stickerColours[colour].colour }}>
                        {sticker.colour === colour ? "✓" : null}
                      </span>
                    </button>
                  ))}
                </div>
              </fieldset>
              <div><p className="label">Profile picture</p>
                <AvatarPicker de={de} name={name || profile.name} initialImage={profile.image} onChange={setPortrait} onPhoto={setPhoto} onError={setError} onUploading={setUploading} />
              </div>
            </div>
          </div>
        </div>
        <div role="tabpanel" id={`${id}-panel-1`} aria-labelledby={`${id}-tab-1`} hidden={tab !== 1}>
          <div className="space-y-4">
            <label className="block"><span className="label">A little about you</span>
              <textarea className="field min-h-24" value={bio} maxLength={600} onChange={e => setBio(e.target.value)} />
              <span className="block text-right text-xs text-ink-muted">{bio.length}/600</span>
            </label>
            <label className="block"><span className="label">Instagram or other social profile (optional)</span>
              <input className="field" value={socialUrl} maxLength={200} inputMode="url" autoCapitalize="none" spellCheck={false}
                onChange={e => setSocialUrl(e.target.value)} placeholder="@yourname or a link to your profile" />
              <span className="mt-1 block text-xs text-ink-muted">Only approved members can see it on your profile.</span>
            </label>
          </div>
        </div>
        <div role="tabpanel" id={`${id}-panel-2`} aria-labelledby={`${id}-tab-2`} hidden={tab !== 2}>
          <div className="space-y-3">
            <p className="text-sm text-ink-muted">A few things about you. Fill in whichever you like.</p>
            {profilePromptKeys.map(key => <label key={key} className="block">
              <span className="label">{(de ? profilePromptsDe : profilePrompts)[key]}</span>
              <textarea rows={2} className="field resize-y [field-sizing:content]" maxLength={PROFILE_ANSWER_MAX}
                value={answers[key] ?? profile.profileAnswers[key] ?? ""} onChange={e => setAnswers(edits => ({ ...edits, [key]: e.target.value }))} />
            </label>)}
          </div>
        </div>
      </fieldset>
    </form>
  </RetroDialog>
  {confirming && <UnsavedChanges kind="profile" de={de} onKeep={() => setConfirming(false)} onDiscard={onClose}
    onSave={() => {
      setConfirming(false);
      requestAnimationFrame(() => form.current?.requestSubmit());
    }} />}
  </>;
}
