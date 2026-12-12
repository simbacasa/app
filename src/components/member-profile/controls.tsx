"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { InviteTrigger } from "@/components/invite-link";
import { ProfileForm, type EditableProfile } from "@/components/profile-form";
import { RetroDialog } from "@/components/v6/retro-dialog";
import { RetroError } from "@/components/v6/retro-error";
import { signOut } from "@/lib/auth-client";
import type { MatchNotificationConnection } from "@/lib/match-notification-preference";

function Icon({ name }: { name: string }) {
  return <Image alt="" src={`/icons/navigation/${name}.png`} width={20} height={20} unoptimized className="shrink-0 [image-rendering:pixelated]" />;
}

export function EditProfileTrigger({ profile, next }: { profile: EditableProfile; next?: string | null }) {
  const [open, setOpen] = useState(Boolean(next));
  const trigger = useRef<HTMLButtonElement>(null);
  function close() {
    setOpen(false);
    requestAnimationFrame(() => trigger.current?.focus({ preventScroll: true }));
  }
  return <>
    <button ref={trigger} type="button" aria-haspopup="dialog" className="btn btn-primary mt-3" onClick={() => setOpen(true)}>Edit profile</button>
    {open && <ProfileForm profile={profile} onClose={close} />}
  </>;
}

export function ProfileAccountActions({ telegramHandle, telegramLinked, isBanned, canInvite, membershipStatus, notifications }: {
  telegramHandle: string | null; telegramLinked: boolean; isBanned: boolean; canInvite: boolean;
  membershipStatus: string; notifications?: MatchNotificationConnection;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const trigger = useRef<HTMLButtonElement>(null);
  function close() {
    setOpen(false);
    setConfirming(false);
    setError("");
    requestAnimationFrame(() => trigger.current?.focus({ preventScroll: true }));
  }
  async function accountAction(action: "sign-out" | "delete") {
    setBusy(true);
    setError("");
    try {
      if (action === "delete") {
        const response = await fetch("/api/profile", { method: "DELETE" });
        if (!response.ok || !(await response.json()).ok) throw new Error();
      } else {
        const result = await signOut();
        if (result.error) throw new Error();
      }
      window.location.assign("/");
    } catch {
      setError(action === "delete" ? "Couldn’t delete your account. Please try again." : "Couldn’t sign out. Please try again.");
      setBusy(false);
      router.refresh();
    }
  }

  return <aside aria-label="Profile actions" className="space-y-2 text-sm">
    {!isBanned && <>
      <Link href="/my-listings" className="btn btn-secondary flex w-fit gap-2"><Icon name="my-posts" /> My Posts</Link>
      <Link href="/profile/membership" className="btn btn-secondary flex w-fit gap-2"><Icon name="profile" /> Membership</Link>
      <p className="text-ink-muted">{membershipStatus}</p>
      {canInvite && <InviteTrigger className="btn btn-secondary flex w-fit gap-2"><Icon name="post" /> Invite a friend</InviteTrigger>}
    </>}
    <button type="button" ref={trigger} aria-haspopup="dialog" className="btn btn-secondary gap-2" onClick={() => setOpen(true)}><Icon name="profile" /> Account settings</button>
    {!telegramHandle && !isBanned && <p className="max-w-xs text-ink-muted">Want to receive direct Telegram messages? Add a username in Telegram, then sync it in Account settings.</p>}

    {open && <RetroDialog title="Account settings" lockScroll onClose={close} busy={busy} footer={
      <button type="button" className="btn btn-secondary" disabled={busy} onClick={close}>Close</button>
    }>
      <div className="space-y-5">
        {!isBanned && <>
          <section aria-labelledby="account-telegram">
            <h3 id="account-telegram" className="v6-h2">Telegram</h3>
            <p className="mt-1 text-sm">{telegramLinked ? "Telegram account connected." : "Telegram account not connected."}</p>
            <p className="mt-1 text-sm text-ink-muted">{telegramHandle ? `Contact username: ${telegramHandle}` : "A Telegram username is optional. Without one, members can’t message you directly through Telegram."}</p>
            <p className="mt-1 text-sm text-ink-muted">Add or change your username in Telegram under Settings, then sign in with Telegram to sync it here.</p>
            <Link href="/sign-in?next=%2Fprofile" className="v6-link inline-flex min-h-11 items-center">{telegramLinked ? "Sync Telegram details" : "Connect Telegram"}</Link>
          </section>
          {notifications && <section aria-labelledby="account-notifications">
            <h3 id="account-notifications" className="v6-h2">Match notifications</h3>
            <p className="mt-1 text-sm text-ink-muted">{notifications.connected ? "The Telegram bot can send your match notifications." : "The Telegram bot isn’t connected for notifications."}</p>
            <div className="flex flex-wrap gap-x-4">
              {notifications.href && <a className="v6-link inline-flex min-h-11 items-center" href={notifications.href} target="_blank" rel="noopener noreferrer">{notifications.label}</a>}
              <Link href="/my-listings" className="v6-link inline-flex min-h-11 items-center">Manage preferences in My Posts</Link>
            </div>
          </section>}
        </>}
        <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => accountAction("sign-out")}>Sign out</button>
        {!isBanned && <section className="border-t border-line pt-3">
          {confirming ? <>
            <h3 className="v6-h2">Delete your account permanently?</h3>
            <p className="mt-1 text-sm text-ink-muted">Your profile, homes, searches, photos and their posts in the Telegram group are removed. Reports you sent about others are kept without your name.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => setConfirming(false)}>Keep account</button>
              <button type="button" className="btn btn-danger" disabled={busy} onClick={() => accountAction("delete")}>Yes, delete</button>
            </div>
          </> : <button type="button" className="v6-link min-h-11" onClick={() => setConfirming(true)}>Delete account</button>}
        </section>}
        {error && <RetroError>{error}</RetroError>}
      </div>
    </RetroDialog>}
  </aside>;
}
