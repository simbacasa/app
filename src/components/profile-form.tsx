"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { PROFILE_QUESTIONS_HEADING, profilePromptKeys, profilePrompts, profilePromptsDe, type ProfileAnswers, type ProfilePromptKey } from "@/lib/profile-prompts";
import { lionAvatarId, lionAvatarUrl, type ProfilePortraitChange } from "@/lib/lion-avatars";
import { stickerColours, stickerFramePalette, stickerPreferences, type StickerPreferences } from "@/lib/profile-sticker";
import { DISPLAY_NAME_MAX, displayNameError, displayNameLength } from "@/lib/display-name";
import { PROFILE_ANSWER_LIMIT_MESSAGE, PROFILE_ANSWER_MAX, PROFILE_BIO_LIMIT_MESSAGE, PROFILE_BIO_MAX, profileTextLength } from "@/lib/profile-text";
import { ApplicationJourneyArt } from "./application-journey-art";
import { ProfileSticker } from "./profile-sticker";
import { ProfilePromptIcon } from "./profile-prompt-icon";
import { AvatarPicker } from "./avatar-picker";
import { UnsavedChanges } from "./unsaved-changes";
import { RetroDialog } from "./v6/retro-dialog";
import { RetroError } from "./v6/retro-error";
import styles from "./profile-form.module.css";

export type EditableProfile = {
  name: string | null;
  bio: string | null;
  socialUrl: string | null;
  profileAnswers: ProfileAnswers;
  image: string | null;
  profileSticker?: StickerPreferences | null;
};

const tabs = ["Your sticker", "About you", PROFILE_QUESTIONS_HEADING] as const;

export function ProfileForm({ profile, onClose, de = false, initialTab = 0 }: { profile: EditableProfile; onClose: () => void; de?: boolean; initialTab?: 0 | 1 }) {
  const router = useRouter();
  const id = useId();
  const form = useRef<HTMLFormElement>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  const saveLock = useRef(false);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [tab, setTab] = useState<number>(initialTab);
  const [compactPreview, setCompactPreview] = useState(false);

  useEffect(() => {
    if (tab !== 0) return;
    const body = form.current?.closest("[data-dialog-body]");
    if (!body) return;

    const update = () => setCompactPreview(body.scrollTop > 16);
    update();
    body.addEventListener("scroll", update, { passive: true });
    return () => body.removeEventListener("scroll", update);
  }, [tab]);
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
  const [openQuestion, setOpenQuestion] = useState<ProfilePromptKey | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const changedAnswers = Object.fromEntries(profilePromptKeys.flatMap(key =>
    answers[key] !== undefined && answers[key].trim() !== (profile.profileAnswers[key] ?? "").trim() ? [[key, answers[key].trim()]] : []));
  const changedBio = bio.trim() !== (profile.bio ?? "").trim();
  const invalidBio = changedBio && profileTextLength(bio) > PROFILE_BIO_MAX;
  const invalidAnswers = profilePromptKeys.filter(key =>
    changedAnswers[key] !== undefined && profileTextLength(changedAnswers[key]) > PROFILE_ANSWER_MAX);
  const dirty = changedSticker || Boolean(photo) || changedName || changedBio || socialUrl !== (profile.socialUrl ?? "")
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
    if (invalidBio || invalidAnswers.length) {
      setTab(invalidBio ? 1 : 2);
      if (!invalidBio) setOpenQuestion(invalidAnswers[0]);
      setError(null);
      requestAnimationFrame(() => document.getElementById(invalidBio ? `${id}-bio` : `${id}-answer-${invalidAnswers[0]}`)?.focus());
      return;
    }
    saveLock.current = true;
    setSaving(true);
    setError(null);
    try {
      const details = JSON.stringify({ ...(changedName ? { name: name.trim() } : {}), ...(changedBio ? { bio: bio.trim() } : {}), socialUrl, profileAnswers: changedAnswers, ...(changedSticker ? { profileSticker: sticker } : {}), ...(photo ? {} : portrait) });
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

  return <><RetroDialog title={de ? "Profil bearbeiten" : "Edit your profile"} writing topAction keepsText lockScroll wide bodyHeight="clamp(14rem, 55dvh, 30rem)"
    bodyClassName={`px-4 py-4 sm:px-5 ${tab === 0 ? styles.stickerBody : ""}`} onClose={close} busy={busy}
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
        {saving ? de ? "Wird gespeichert…" : "Saving…" : de ? <><span className="max-sm:sr-only">Änderungen </span><span className="max-sm:capitalize">speichern</span></> : <>Save<span className="max-sm:sr-only"> changes</span></>}
      </button>
    </div>}
  >
    <form ref={form} id={id} onSubmit={submit}>
      {error && <div className="mb-3"><RetroError>{error}</RetroError></div>}
      <fieldset disabled={saving}>
        <div role="tabpanel" id={`${id}-panel-0`} aria-labelledby={`${id}-tab-0`} hidden={tab !== 0}>
          <div className="grid gap-5 sm:grid-cols-[12rem_minmax(0,1fr)]">
            <div className={styles.preview} data-compact={compactPreview || undefined}>
              <figure className={styles.previewContent}>
                <ProfileSticker className={styles.sticker} name={name.trim() || "Your name"} image={previewImage} preferences={sticker} />
                <figcaption className="text-sm text-ink-muted">This is your profile sticker.</figcaption>
              </figure>
            </div>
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

              <fieldset className={styles.colourPicker}>
                <legend className="label">Sticker colour</legend>
                {!Object.hasOwn(stickerFramePalette, sticker.colour) &&
                  <span className="sr-only">Current sticker colour: {stickerColours[sticker.colour].label}</span>}
                <div className={styles.colourSwatches}>
                  {(Object.keys(stickerFramePalette) as (keyof typeof stickerFramePalette)[]).map(colour => (
                    <button key={colour} type="button" aria-label={stickerColours[colour].label}
                      aria-pressed={sticker.colour === colour} title={stickerColours[colour].label}
                      onClick={() => setSticker({ colour, pattern: "plain" })}
                      className="group grid min-h-11 min-w-11 place-items-center outline-offset-2 focus-visible:outline-2 focus-visible:outline-petrol">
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
            {tab === 1 && <div className="mx-auto max-w-[14rem]"><ApplicationJourneyArt scene="aboutYou" /></div>}
            <label className="block"><span className="label">{de ? "Ein bisschen über dich." : "A little about you."}</span>
              <textarea id={`${id}-bio`} className="field min-h-24" value={bio} onChange={e => setBio(e.target.value)}
                placeholder={de ? "Erzähl der Community etwas über dich..." : "Tell the community something about yourself..."}
                aria-invalid={invalidBio} aria-describedby={`${id}-bio-visibility ${id}-bio-count${invalidBio ? ` ${id}-bio-error` : ""}`} />
              <span id={`${id}-bio-visibility`} className="mt-1 block text-xs text-ink-muted">
                {de ? "Optional. Nur bestätigte Mitglieder können deinen Profiltext sehen." : "Optional. Only approved members can see what you share here."}
              </span>
              <span id={`${id}-bio-count`} className="block text-right text-xs text-ink-muted">{profileTextLength(bio)}/{PROFILE_BIO_MAX}</span>
              {invalidBio && <span id={`${id}-bio-error`} className="block text-sm text-petrol">{PROFILE_BIO_LIMIT_MESSAGE}</span>}
            </label>
            <label className="block"><span className="label">{de ? "Social-Media-Profil oder Website" : "Social profile or website"}</span>
              <input className="field" value={socialUrl} maxLength={200} inputMode="url" autoCapitalize="none" spellCheck={false}
                onChange={e => setSocialUrl(e.target.value)} aria-describedby={`${id}-social-hint`}
                placeholder={de ? "Link zu deinem Profil oder deiner Website" : "Link to your profile or website"} />
              <span id={`${id}-social-hint`} className="mt-1 block text-xs text-ink-muted">
                {de ? "Nur wenn du den Link teilen möchtest." : "Only if you’d like to share it."}
              </span>
            </label>
          </div>
        </div>
        <div role="tabpanel" id={`${id}-panel-2`} aria-labelledby={`${id}-tab-2`} hidden={tab !== 2}>
          <div className="space-y-2.5">
            <p className="mb-3 text-sm text-ink-muted">{de ? "Beantworte die Fragen, die dir gefallen." : "Fill in whichever you like."}</p>
            {profilePromptKeys.map(key => {
              const value = answers[key] ?? profile.profileAnswers[key] ?? "";
              const invalid = invalidAnswers.includes(key);
              const expanded = openQuestion === key;
              const fieldId = `${id}-answer-${key}`;
              return <div key={key} className="border border-petrol bg-paper shadow-[2px_2px_0_var(--color-line-strong)]">
                <button type="button" aria-expanded={expanded} aria-controls={`${fieldId}-panel`}
                  aria-labelledby={`${fieldId}-question`}
                  onClick={() => setOpenQuestion(expanded ? null : key)}
                  className={`flex min-h-11 w-full items-start gap-3 px-3 py-2 text-left font-sans text-petrol hover:bg-petrol-tint focus-visible:outline-offset-[-3px] ${expanded ? "bg-petrol-tint" : ""}`}>
                  <ProfilePromptIcon prompt={key} />
                  <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                    <span id={`${fieldId}-question`} className="block text-sm font-medium">{(de ? profilePromptsDe : profilePrompts)[key]}</span>
                    {!expanded && value.trim() && <span className="mt-1 block whitespace-pre-wrap text-sm text-ink-soft">{value.trim()}</span>}
                  </span>
                  <span aria-hidden="true" className="shrink-0 font-retro text-xl leading-5">{expanded ? "−" : "+"}</span>
                </button>
                <div id={`${fieldId}-panel`} hidden={!expanded} className="px-3 py-2">
                  <textarea id={fieldId} rows={2} className="field resize-y [field-sizing:content]"
                    aria-labelledby={`${fieldId}-question`}
                    aria-invalid={invalid} aria-describedby={`${fieldId}-count${invalid ? ` ${fieldId}-error` : ""}`}
                    value={value} onChange={e => setAnswers(edits => ({ ...edits, [key]: e.target.value }))} />
                  <p id={`${fieldId}-count`} className="mt-1 text-right text-xs tabular-nums text-ink-muted">{profileTextLength(value)}/{PROFILE_ANSWER_MAX}</p>
                  {invalid && <p id={`${fieldId}-error`} className="mt-1 text-sm text-petrol">{PROFILE_ANSWER_LIMIT_MESSAGE}</p>}
                </div>
              </div>;
            })}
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
