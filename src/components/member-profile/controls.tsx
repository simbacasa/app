"use client";

import { objectToInvitationVisibility } from "@/app/profile/invitation-privacy";
import Image from "next/image";
import Link from "next/link";
import { MyPostsLink } from "@/components/my-posts-back";
import { useRouter } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";
import { InviteTrigger } from "@/components/invite-link";
import { ProfileForm, type EditableProfile } from "@/components/profile-form";
import { RetroDialog } from "@/components/v6/retro-dialog";
import { Avatar } from "@/components/avatar";
import { LionSeal } from "@/components/v6/lion-seal";
import { RetroError } from "@/components/v6/retro-error";
import { signOut } from "@/lib/auth-client";
import type { MatchNotificationConnection } from "@/lib/match-notification-preference";

function Icon({ name }: { name: string }) {
  return <Image alt="" src={`/icons/navigation/${name}.png`} width={20} height={20} unoptimized className="shrink-0 [image-rendering:pixelated]" />;
}

export function EditProfileTrigger({ profile, next, photograph = false }: {
  profile: EditableProfile; next?: string | null; photograph?: boolean;
}) {
  const [open, setOpen] = useState(!photograph && Boolean(next));
  const trigger = useRef<HTMLButtonElement>(null);
  function close() {
    setOpen(false);
    requestAnimationFrame(() => trigger.current?.focus({ preventScroll: true }));
  }
  return <>
    <button ref={trigger} type="button" aria-haspopup="dialog" aria-label={photograph ? "Add a profile photograph" : undefined}
      className={photograph ? "block w-full cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2" : "btn btn-primary mt-3"}
      onClick={() => setOpen(true)}>
      {photograph ? <Avatar name={profile.name} image={null} size="profile" /> : "Edit profile"}
    </button>
    {open && <ProfileForm profile={profile} onClose={close} />}
  </>;
}

const actionClass = "btn btn-secondary flex !min-h-11 w-full min-w-0 !justify-start gap-1.5 px-2 text-left leading-tight sm:gap-2 sm:px-3";

export function ProfileAccountActions({ telegramHandle, telegramLinked, isBanned, canInvite, membershipStatus, membershipContent, membershipTitle, notifications, invitationHidden }: {
  telegramHandle: string | null; telegramLinked: boolean; isBanned: boolean; canInvite: boolean;
  membershipStatus: string; membershipContent?: ReactNode; membershipTitle: string; notifications?: MatchNotificationConnection; invitationHidden?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [membershipOpen, setMembershipOpen] = useState(false);
  const membershipTrigger = useRef<HTMLButtonElement>(null);
  const messagingTrigger = useRef<HTMLButtonElement>(null);
  const accountReturn = useRef<HTMLButtonElement | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const trigger = useRef<HTMLButtonElement>(null);
  function close() {
    setOpen(false);
    setConfirming(false);
    setError("");
    requestAnimationFrame(() => accountReturn.current?.focus({ preventScroll: true }));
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

  return <aside aria-label="Profile actions" className="w-full max-w-[24rem] text-sm md:col-start-2 md:row-span-2 md:row-start-1 md:max-w-[18rem]">
    <div className="grid auto-rows-fr grid-cols-2 gap-2 md:grid-cols-1">
      {!isBanned && <>
        <MyPostsLink className={actionClass}><Icon name="my-posts" /> My Posts</MyPostsLink>
        <button type="button" ref={membershipTrigger} aria-haspopup="dialog" className={actionClass}
          onClick={() => setMembershipOpen(true)}><LionSeal size={20} /> Membership</button>
        {canInvite && <InviteTrigger className={actionClass}>
          <Image alt="" src="/landing/community-together.png" width={20} height={20} unoptimized className="shrink-0 [image-rendering:pixelated]" />
          Invite a friend
        </InviteTrigger>}
      </>}
      <button type="button" ref={trigger} aria-haspopup="dialog" className={actionClass}
        onClick={() => { accountReturn.current = trigger.current; setOpen(true); }}><Icon name="settings" /> Account settings</button>
    </div>
    {!isBanned && <p className="mt-2 text-ink-muted">{membershipStatus}</p>}
    {!telegramHandle && !isBanned && <button type="button" ref={messagingTrigger} aria-haspopup="dialog" className="v6-link min-h-11 text-left"
      onClick={() => { accountReturn.current = messagingTrigger.current; setOpen(true); }}>Set up direct messaging</button>}

    {membershipOpen && membershipContent && <RetroDialog title={membershipTitle} lockScroll onClose={() => {
      setMembershipOpen(false);
      requestAnimationFrame(() => membershipTrigger.current?.focus({ preventScroll: true }));
    }}>{membershipContent}</RetroDialog>}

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
              <MyPostsLink className="v6-link inline-flex min-h-11 items-center">Manage preferences in My Posts</MyPostsLink>
            </div>
          </section>}
        </>}
        {invitationHidden !== undefined && (
          <section aria-labelledby="account-invitation-privacy">
            <h3 id="account-invitation-privacy" className="v6-h2">Invitation privacy</h3>
            {invitationHidden ? <p className="mt-1 text-sm text-ink-muted">Your join is hidden from invitation history and join notifications.</p> : (
              <form action={objectToInvitationVisibility}>
                <p className="mt-1 text-sm text-ink-muted">You can object to sharing your join with the member who invited you. This hides it from their invitation history and join notifications.</p>
                <button className="v6-link min-h-11">Hide my join</button>
              </form>
            )}
          </section>
        )}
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
