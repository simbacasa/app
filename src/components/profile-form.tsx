"use client";

import { useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { PROFILE_ANSWER_MAX, profilePromptKeys, profilePrompts, profilePromptsDe, type ProfileAnswers } from "@/lib/profile-prompts";
import { lionAvatarId, lionAvatarsEnabled, type ProfilePortraitChange } from "@/lib/lion-avatars";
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
};

const tabs = ["About you", "Little things"] as const;

export function ProfileForm({ profile, onClose, de = false }: { profile: EditableProfile; onClose: () => void; de?: boolean }) {
  const router = useRouter();
  const id = useId();
  const form = useRef<HTMLFormElement>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  const saveLock = useRef(false);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [tab, setTab] = useState(0);
  const [name, setName] = useState(profile.name ?? "");
  const [bio, setBio] = useState(profile.bio ?? "");
  const [socialUrl, setSocialUrl] = useState(profile.socialUrl ?? "");
  const [portrait, setPortrait] = useState<ProfilePortraitChange>();
  const [photo, setPhoto] = useState<File | null>(null);
  const [answers, setAnswers] = useState<ProfileAnswers>({});
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const changedAnswers = Object.fromEntries(profilePromptKeys.flatMap(key =>
    answers[key] !== undefined && answers[key] !== (profile.profileAnswers[key] ?? "") ? [[key, answers[key]]] : []));
  const dirty = Boolean(photo) || name !== (profile.name ?? "") || bio !== (profile.bio ?? "") || socialUrl !== (profile.socialUrl ?? "")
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
    const target = event.key === "Home" ? 0 : event.key === "End" ? 1 : 1 - tab;
    setTab(target);
    tabRefs.current[target]?.focus();
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || saveLock.current) return;
    if (!name.trim()) {
      setTab(0);
      setError(de ? "Gib einen Anzeigenamen ein." : "Enter a display name.");
      requestAnimationFrame(() => nameInput.current?.focus());
      return;
    }
    saveLock.current = true;
    setSaving(true);
    setError(null);
    try {
      const details = JSON.stringify({ name, bio, socialUrl, profileAnswers: changedAnswers, ...(photo ? {} : portrait) });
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

  return <><RetroDialog title={de ? "Profil bearbeiten" : "Edit your profile"} lockScroll onClose={close} busy={busy}
    subheader={<div role="tablist" aria-label="Profile sections" className="flex flex-wrap gap-2">
      {tabs.map((label, index) => <button key={label} type="button" role="tab"
        id={`${id}-tab-${index}`} aria-controls={`${id}-panel-${index}`} aria-selected={tab === index}
        tabIndex={tab === index ? 0 : -1} ref={element => { tabRefs.current[index] = element; }}
        className={`btn ${tab === index ? "btn-primary" : "btn-secondary"}`}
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
          <div className="space-y-4">
            <div><span className="label">{lionAvatarsEnabled() ? "Profile picture" : "Profile photograph"}</span>
              <AvatarPicker de={de} name={name || profile.name} initialImage={profile.image} onChange={setPortrait} onPhoto={setPhoto} onError={setError} onUploading={setUploading} />
            </div>
            <label className="block"><span className="label">Display name</span>
              <input ref={nameInput} className="field" value={name} maxLength={80} onChange={e => setName(e.target.value)} />
            </label>
            <label className="block"><span className="label">Personal introduction</span>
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
        <div role="tabpanel" id={`${id}-panel-1`} aria-labelledby={`${id}-tab-1`} hidden={tab !== 1}>
          <div className="space-y-3">
            <p className="text-sm text-ink-muted">Answer whichever questions you like. It&apos;s a little way for others to get to know you.</p>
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
