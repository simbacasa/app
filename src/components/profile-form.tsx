"use client";

import { RetroError } from "@/components/v6/retro-error";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { signOut } from "@/lib/auth-client";
import { NUDGE_DISMISSED_COOKIE, PROFILE_ANSWER_MAX, profilePromptKeys, profilePrompts, type ProfileAnswers, type ProfilePromptKey } from "@/lib/profile-prompts";
import { AvatarPicker } from "./avatar-picker";

export function ProfileForm({
  name: initialName,
  bio: initialBio,
  socialUrl: initialSocialUrl,
  profileAnswers,
  image: initialImage,
  telegramHandle,
  next,
  showCompletionReminder,
}: {
  name: string | null;
  bio: string | null;
  socialUrl: string | null;
  profileAnswers: ProfileAnswers;
  image: string | null;
  telegramHandle: string | null;
  next: string | null;
  showCompletionReminder: boolean;
}) {
  const router = useRouter();
  const [name, setName] = useState(initialName ?? "");
  const [bio, setBio] = useState(initialBio ?? "");
  const [socialUrl, setSocialUrl] = useState(initialSocialUrl ?? "");
  // undefined: photo unchanged; null: removed; string: newly uploaded key.
  const [avatarKey, setAvatarKey] = useState<string | null | undefined>(undefined);
  const [savedAnswers, setSavedAnswers] = useState(profileAnswers);
  const [answerEdits, setAnswerEdits] = useState<ProfileAnswers>({});
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [reminderDismissed, setReminderDismissed] = useState(false);
  const missingPhoto = !initialImage;
  const missingAnswer = !Object.values(savedAnswers).some((answer) => answer?.trim());

  function dismissReminder() {
    document.cookie = `${NUDGE_DISMISSED_COOKIE}=1; path=/; max-age=${60 * 60 * 24 * 30}; samesite=lax`;
    setReminderDismissed(true);
  }

  function editAnswer(key: ProfilePromptKey, value: string) {
    setAnswerEdits((edits) => ({ ...edits, [key]: value }));
    setSaved(false);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);

    const response = await fetch("/api/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, bio, socialUrl, profileAnswers: answerEdits, ...(avatarKey !== undefined ? { avatarKey } : {}) }),
    });

    if (!response.ok) {
      const body = (await response.json()) as { error?: string };
      setError(body.error ?? "Couldn't save that.");
      setSaving(false);
      return;
    }

    setSavedAnswers((answers) => ({ ...answers, ...answerEdits }));
    setAnswerEdits({});
    setSaved(true);
    setSaving(false);
    setAvatarKey(undefined);
    router.refresh();
    if (next) router.push(next);
  }

  return (
    <>
      {showCompletionReminder && !reminderDismissed && (missingPhoto || missingAnswer) && (
        <aside className="mb-4 flex items-center gap-3 bg-petrol-tint px-4 py-2 text-sm text-petrol-deep">
          <p className="min-w-0 flex-1">
            Make your profile yours.{" "}
            {missingPhoto && missingAnswer ? "Add a photo or answer a question."
              : missingPhoto ? "Add a profile photo." : "Answer a profile question."}{" "}
            <a className="v6-link font-medium" href={missingPhoto ? "#profile-photo" : "#profile-questions"}>Edit profile</a>
          </p>
          <button type="button" aria-label="Dismiss profile reminder" onClick={dismissReminder}
            className="btn btn-secondary min-h-11 min-w-11 shrink-0">×</button>
        </aside>
      )}
      <form onSubmit={submit} suppressHydrationWarning className="card p-5 space-y-5">
        <div id="profile-photo">
          <span className="label">Profile photo</span>
          <AvatarPicker name={name || initialName} initialImage={initialImage}
                        onChange={(key) => { setAvatarKey(key); setSaved(false); }}
                        onError={setError} onUploading={setUploading} />
        </div>

        <div>
          <label className="label" htmlFor="name">Your name</label>
          <input suppressHydrationWarning id="name" className="field" value={name} maxLength={80}
                 onChange={(e) => { setName(e.target.value); setSaved(false); }}
                 placeholder="How other members will see you" />
          <p className="mt-1.5 text-xs text-ink-faint">
            Taken from Telegram when you first sign in. You can use a different one here.
          </p>
        </div>

        <div>
          <label className="label" htmlFor="bio">About you</label>
          <textarea suppressHydrationWarning id="bio" className="field min-h-28" value={bio} maxLength={600}
                    onChange={(e) => { setBio(e.target.value); setSaved(false); }}
                    placeholder="What you do, where you're based, what you're like to live with…" />
          <p className="mt-1.5 text-xs text-ink-faint text-right tabular-nums">{bio.length}/600</p>
        </div>

        <div>
          <label className="label" htmlFor="social">Instagram or other social profile <span className="font-normal text-ink-faint">(optional)</span></label>
          <input suppressHydrationWarning id="social" className="field" value={socialUrl} maxLength={200}
                 inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false}
                 onChange={(e) => { setSocialUrl(e.target.value); setSaved(false); }}
                 placeholder="@yourname or a link to your profile" />
          <p className="mt-1.5 text-xs text-ink-faint">
            Helps members get a feel for who you are. Only approved members see it, on your profile.
          </p>
        </div>

        <div>
          <span className="label">Telegram</span>
          <p className={`text-sm ${telegramHandle ? "" : "text-ink-faint"}`}>
            {telegramHandle ?? "No username yet"}
          </p>
          <p className="mt-1.5 text-xs text-ink-faint">
            This is how members reach you. It comes from Telegram: change it
            there, then sign in again. It's only shown to signed-in members who
            press "show contact".
          </p>
        </div>

        <fieldset id="profile-questions" disabled={saving} className="space-y-5 border-t border-line pt-4">
          <legend className="v6-h2 pr-3">Make your profile yours</legend>
          <p className="text-sm text-ink-soft">
            Answer any of these questions. Approved members can see your answers on your profile.
          </p>
          {profilePromptKeys.map((key) => {
            const value = answerEdits[key] ?? savedAnswers[key] ?? "";
            return (
              <div key={key}>
                <label className="label" htmlFor={key}>{profilePrompts[key]}</label>
                <textarea id={key} className="field min-h-20" maxLength={PROFILE_ANSWER_MAX}
                          value={value}
                          onChange={(e) => editAnswer(key, e.target.value)} />
              </div>
            );
          })}
        </fieldset>

        {error && <RetroError>{error}</RetroError>}

        <div className="flex items-center justify-end gap-3">
          {saved && <span className="text-xs text-ink-faint">Saved</span>}
          <button type="submit" disabled={saving || uploading} className="btn btn-primary">
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      </form>

      <div className="mt-6">
        <AccountActions onSignOut={() => signOut().then(() => router.push("/"))} />
      </div>
    </>
  );
}

/** Sign out and delete side by side; deleting asks once more in place. */
function AccountActions({ onSignOut }: { onSignOut: () => void }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <div className="btn-row">
        <button onClick={onSignOut} className="btn btn-secondary">Sign out</button>
        <button onClick={() => setConfirming(true)} className="btn btn-danger">Delete account</button>
      </div>
    );
  }

  return (
    <div className="card p-4">
      <p className="text-sm text-ink-soft text-center">Delete your account, permanently?</p>
      <p className="mt-1 text-xs text-ink-muted text-center">
        Your profile, homes, searches, photos and their posts in the Telegram group are removed.
        Reports you sent about others are kept without your name.
      </p>
      <div className="btn-row mt-3">
        <button onClick={() => setConfirming(false)} className="btn btn-secondary">
          No
        </button>
        <button
          onClick={async () => {
            await fetch("/api/profile", { method: "DELETE" });
            router.push("/");
          }}
          className="btn btn-danger"
        >
          Yes, delete
        </button>
      </div>
    </div>
  );
}
