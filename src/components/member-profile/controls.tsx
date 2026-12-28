"use client";


import { changeConnectionVisibility } from "@/app/profile/connection-visibility";
import { objectToInvitationVisibility } from "@/app/profile/invitation-privacy";
import Image from "next/image";
import Link from "next/link";
import { draftsAnchor } from "@/lib/account-draft-types";
import { MyPostsLink } from "@/components/my-posts-back";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { InviteTrigger } from "@/components/invite-link";
import { ProfileForm, type EditableProfile } from "@/components/profile-form";
import { MembershipWindowTitle } from "@/components/membership-management";
import { RetroDialog } from "@/components/v6/retro-dialog";
import { ProfileSticker } from "@/components/profile-sticker";
import { Avatar } from "@/components/avatar";
import { LionSeal } from "@/components/v6/lion-seal";
import styles from "@/components/support-simbacasa.module.css";
import { AccountEmailForm } from "@/components/account-email-form";
import type { User } from "@/db/schema";
import { RetroError } from "@/components/v6/retro-error";
import { signOut } from "@/lib/auth-client";

function Icon({ name }: { name: string }) {
  return <Image alt="" src={`/icons/navigation/${name}.png`} width={20} height={20} unoptimized className="shrink-0 [image-rendering:pixelated]" />;
}

export function EditProfileTrigger({ profile, next, editProfile, photograph = false, introduction = false, de = false }: {
  profile: EditableProfile; next?: string | null; editProfile?: boolean; photograph?: boolean; introduction?: boolean; de?: boolean;
}) {
  const [open, setOpen] = useState(!photograph && Boolean(editProfile || next));
  const trigger = useRef<HTMLButtonElement>(null);
  function close() {
    setOpen(false);
    if (editProfile) {
      const url = new URL(window.location.href);
      url.searchParams.delete("edit");
      window.history.replaceState(null, "", url);
    }
    requestAnimationFrame(() => trigger.current?.focus({ preventScroll: true }));
  }
  return <>
    <button ref={trigger} type="button" aria-haspopup="dialog" aria-label={photograph ? (de ? "Profilfoto hinzufügen" : "Add a profile photo") : undefined}
      className={photograph ? "block w-full cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2" : introduction ? "v6-link inline-flex min-h-11 items-center text-sm" : "btn btn-primary"}
      onClick={() => setOpen(true)}>
      {photograph ? <ProfileSticker name={profile.name ?? "Your name"} preferences={profile.profileSticker} /> : introduction ? (de ? "Vorstellung hinzufügen" : "Add an introduction") : (de ? "Profil bearbeiten" : "Edit profile")}
    </button>
    {open && <ProfileForm profile={profile} onClose={close} de={de} initialTab={introduction ? 1 : 0} />}
  </>;
}

const actionClass = "btn btn-secondary flex !min-h-11 w-full min-w-0 !justify-start gap-1.5 px-2 text-left leading-tight sm:gap-2 sm:px-3";

export function ProfileAccountActions({ telegramHandle, telegramLinked, isBanned, canInvite, accountEmail, pendingEmail, suggestedEmail, verificationStatus, de, membershipContent, membershipTitle, membershipHref, connectionVisibility, invitationHidden, supportHref, draftKinds = [], paidMembership = false }: {
  telegramHandle: string | null; telegramLinked: boolean; isBanned: boolean; canInvite: boolean;
  accountEmail: string | null; pendingEmail?: string; suggestedEmail?: string; verificationStatus: User["idCheckStatus"]; de: boolean;
  membershipContent?: ReactNode; membershipTitle?: string; membershipHref?: string; connectionVisibility?: boolean; invitationHidden?: boolean; supportHref?: string;
  /** Deleting the account ends a paid membership without a refund. */
  paidMembership?: boolean;
  /** One entry per unfinished draft. Private to the owner. */
  draftKinds?: ("offer" | "search")[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [declarationTitle, setDeclarationTitle] = useState<string>();
  const [membershipOpen, setMembershipOpen] = useState(false);
  const membershipTrigger = useRef<HTMLButtonElement>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const trigger = useRef<HTMLButtonElement>(null);
  const errorMessage = useRef<HTMLDivElement>(null);
  // The message sits at the end of a scrolling window, so bring it into view.
  useEffect(() => {
    if (error) errorMessage.current?.scrollIntoView({ block: "nearest" });
  }, [error]);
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

  const settingsTitle = de ? "Kontoeinstellungen" : "Account settings";
  // Straight to the drafts. With both kinds, My Posts lists the home drafts first.
  const draftSection = draftKinds.length ? draftsAnchor[draftKinds.includes("offer") ? "offer" : "search"] : undefined;
  const verificationLabel = {
    verified: de ? "Identität bestätigt" : "Identity verified",
    submitted: de ? "Prüfung läuft" : "Verification pending",
    rejected: de ? "Erneute Prüfung nötig" : "Verification needs attention",
    none: de ? "Identität noch nicht bestätigt" : "Identity not verified",
  }[verificationStatus];

  return <aside aria-label={de ? "Profilmenü" : "Profile actions"} className={`mt-3 w-full text-sm sm:mt-4 ${supportHref ? styles.profileActions : ""}`}>
    <div className={supportHref ? styles.profileGrid : "grid auto-rows-fr grid-cols-2 gap-2 sm:grid-cols-4"}>
      {!isBanned && <>
        <MyPostsLink className={actionClass} section={draftSection}><Icon name="my-posts" /> <span className={draftKinds.length ? "[word-spacing:-0.25em]" : undefined}>
          <span className="whitespace-nowrap">{de ? "Meine Beiträge" : "My Posts"}{draftKinds.length > 0 && " ·"}</span>
          {draftKinds.length > 0 && <> <span className="whitespace-nowrap">{draftKinds.length} {draftKinds.length === 1 ? "draft" : "drafts"}</span></>}
        </span></MyPostsLink>
        {membershipHref ? <Link href={membershipHref} className={actionClass}><LionSeal size={20} /> {de ? "Mitgliedschaft" : "Membership"}</Link> :
        <button type="button" ref={membershipTrigger} aria-haspopup="dialog" className={actionClass}
          onClick={() => setMembershipOpen(true)}><LionSeal size={20} /> {de ? "Mitgliedschaft" : "Membership"}</button>}
        {canInvite && <InviteTrigger className={actionClass}>
          <Image alt="" src="/landing/community-together.png" width={20} height={20} unoptimized className="shrink-0 [image-rendering:pixelated]" />
          {de ? "Freunde einladen" : "Invite a friend"}
        </InviteTrigger>}
      </>}
      <button type="button" ref={trigger} aria-haspopup="dialog" className={actionClass}
        onClick={() => setOpen(true)}><Icon name="settings" /> {settingsTitle}</button>
      {!isBanned && supportHref && <Link href={supportHref}
        className={`${actionClass}${canInvite ? ` ${styles.profileAction}` : ""}`}>
        <span className={styles.pixelHeart} aria-hidden="true" />
        {de ? "SimbaCasa unterstützen" : "Support SimbaCasa"}
      </Link>}
    </div>

    {membershipOpen && membershipContent && <RetroDialog title={declarationTitle ?? membershipTitle ?? "Membership"} lockScroll seafoam onClose={() => {
      setMembershipOpen(false);
      setDeclarationTitle(undefined);
      requestAnimationFrame(() => membershipTrigger.current?.focus({ preventScroll: true }));
    }}><MembershipWindowTitle.Provider value={setDeclarationTitle}>{membershipContent}</MembershipWindowTitle.Provider></RetroDialog>}

    {open && <RetroDialog title={settingsTitle} lockScroll onClose={close} busy={busy} footer={
      <button type="button" className="btn btn-secondary" disabled={busy} onClick={close}>{de ? "Schließen" : "Close"}</button>
    }>
      <div className="space-y-5">
        {!isBanned && <>
          <section aria-labelledby="account-email">
            <h3 id="account-email" className="v6-h2">{de ? "Konto-E-Mail" : "Account email"}</h3>
            <p className="mt-1 break-words text-sm text-ink-muted">{accountEmail ?? (de ? "Keine E-Mail-Adresse hinterlegt." : "No account email set.")}</p>
            <details>
              <summary className="v6-link min-h-11 cursor-pointer py-3">{de ? "Konto-E-Mail verwalten" : "Manage account email"}</summary>
              <AccountEmailForm address={accountEmail ?? undefined} pending={pendingEmail} initialAddress={suggestedEmail} de={de} />
            </details>
          </section>
          <section aria-labelledby="account-verification">
            <h3 id="account-verification" className="v6-h2">{de ? "Identitätsprüfung" : "Identity verification"}</h3>
            <p className="mt-1 text-sm text-ink-muted">{verificationLabel}</p>
            {(verificationStatus === "none" || verificationStatus === "rejected") && (
              <Link href={de ? "/verify?lang=de" : "/verify"} className="v6-link inline-flex min-h-11 items-center">
                {de ? "Identität bestätigen" : "Verify your identity"}
              </Link>
            )}
          </section>
          <section aria-labelledby="account-telegram">
            <h3 id="account-telegram" className="v6-h2">Telegram</h3>
            <p className="mt-1 text-sm">{telegramLinked ? (de ? "Telegram-Konto verbunden." : "Telegram account connected.") : (de ? "Telegram-Konto nicht verbunden." : "Telegram account not connected.")}</p>
            <p className="mt-1 text-sm text-ink-muted">{telegramHandle ? `${de ? "Kontaktname" : "Contact username"}: ${telegramHandle}` : (de ? "Zum Veröffentlichen brauchst du einen Telegram-Nutzernamen. Ohne ihn können dir Mitglieder dort keine Direktnachrichten senden." : "You need a Telegram username to publish a post. Without one, members can’t message you on Telegram.")}</p>
            <p className="mt-1 text-sm text-ink-muted">{de ? "Ändere deinen Nutzernamen in den Telegram-Einstellungen und melde dich erneut mit Telegram an, um ihn hier zu übernehmen." : "Add or change your username in Telegram under Settings, then sign in with Telegram to sync it here."}</p>
            <Link href={de ? "/sign-in?next=%2Fprofile%3Flang%3Dde&lang=de" : "/sign-in?next=%2Fprofile"} className="v6-link inline-flex min-h-11 items-center">{telegramLinked ? (de ? "Telegram-Daten aktualisieren" : "Sync Telegram details") : (de ? "Telegram verbinden" : "Connect Telegram")}</Link>
          </section>
        </>}
        {(connectionVisibility !== undefined || invitationHidden !== undefined) && (
          <section aria-labelledby="account-privacy">
            <h3 id="account-privacy" className="v6-h2">{de ? "Datenschutz" : "Privacy"}</h3>
            {connectionVisibility !== undefined && (
              <details className="mt-1">
                <summary className="v6-link min-h-11 cursor-pointer py-3">{de ? "Einladungsverbindungen" : "Invitation connections"}</summary>
                <form action={changeConnectionVisibility}>
                  <p className="text-sm text-ink-muted">{de
                    ? "Eingeladene und einladende Mitglieder erscheinen auf Profilen nur, wenn beide zustimmen. Ihr könnt eure Zustimmung jederzeit zurückziehen."
                    : "Inviters and the members they invited appear on profiles only when both choose to show the connection. Either of you can hide it at any time."}</p>
                  <button type="submit" className="v6-link min-h-11 text-sm" name="visibility" value={connectionVisibility ? "hide" : "show"}>
                    {connectionVisibility ? (de ? "Verbindungen ausblenden" : "Hide invitation connections") : (de ? "Verbindungen anzeigen" : "Show invitation connections")}
                  </button>
                </form>
              </details>
            )}
            {invitationHidden !== undefined && (
              <section aria-labelledby="account-invitation-privacy">
                <h3 id="account-invitation-privacy" className="font-medium">{de ? "Datenschutz für Einladungen" : "Invitation privacy"}</h3>
                {invitationHidden ? <p className="mt-1 text-sm text-ink-muted">{de ? "Dein Beitritt ist im Einladungsverlauf und in Benachrichtigungen ausgeblendet." : "Your join is hidden from invitation history and join notifications."}</p> : (
                  <form action={objectToInvitationVisibility}>
                    <p className="mt-1 text-sm text-ink-muted">{de ? "Du kannst der Mitteilung deines Beitritts an die Person widersprechen, die dich eingeladen hat. Dein Beitritt wird dann im Einladungsverlauf und in Benachrichtigungen ausgeblendet." : "You can object to sharing your join with the member who invited you. This hides it from their invitation history and join notifications."}</p>
                    <button className="v6-link min-h-11">{de ? "Meinen Beitritt ausblenden" : "Hide my join"}</button>
                  </form>
                )}
              </section>
            )}
          </section>
        )}
        <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => accountAction("sign-out")}>{de ? "Abmelden" : "Sign out"}</button>
        {!isBanned && <section className="border-t border-line pt-3">
          {confirming ? <>
            <h3 className="v6-h2">{de ? "Konto endgültig löschen?" : "Delete your account permanently?"}</h3>
            <p className="mt-1 text-sm text-ink-muted">{de ? "Dein Profil, deine Angebote, Gesuche, Fotos und zugehörigen Telegram-Beiträge werden gelöscht. Bewertungen, die du geschrieben hast, bleiben ohne deinen Namen und dein Foto stehen. Bewertungen über dich werden gelöscht. Meldungen über andere Personen bleiben ohne deinen Namen erhalten." : "Your profile, homes, searches, photos and their posts in the Telegram group are removed. Reviews you wrote stay without your name and photo. Reviews about you are deleted. Reports you sent about others are kept without your name."}</p>
            {paidMembership && <div className="mt-3 space-y-2 border border-petrol bg-paper p-3 text-sm">
              <p className="font-medium">{de ? "Deine Mitgliedschaft endet sofort. Nicht genutzte Tage erstatten wir nicht." : "Your membership ends straight away and we don’t refund unused days."}</p>
              <p>{de ? <>Möchtest du die bezahlte Zeit noch nutzen? Dann <Link href="/membership/cancel?lang=de" className="v6-link">kündige</Link> und lösche dein Konto später.</>
                : <>Want to use the time you’ve paid for? <Link href="/membership/cancel?lang=en" className="v6-link">Cancel your membership</Link> and delete your account later.</>}</p>
              <p>{de ? <>In den ersten 14 Tagen deiner Mitgliedschaft kannst du den <Link href="/membership/withdraw?lang=de" className="v6-link">Vertrag widerrufen</Link> und bekommst dein Geld zurück. Mach das am besten, bevor du dein Konto löschst.</>
                : <>In the first 14 days of your membership you can <Link href="/membership/withdraw?lang=en" className="v6-link">withdraw from the contract</Link> and get your money back. It’s best to do that before you delete your account.</>}</p>
            </div>}
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => setConfirming(false)}>{de ? "Konto behalten" : "Keep account"}</button>
              <button type="button" className="btn btn-danger" disabled={busy} onClick={() => accountAction("delete")}>{de ? "Ja, löschen" : "Yes, delete"}</button>
            </div>
          </> : <button type="button" className="v6-link min-h-11" onClick={() => setConfirming(true)}>{de ? "Konto löschen" : "Delete account"}</button>}
        </section>}
        {error && <div ref={errorMessage}><RetroError>{error}</RetroError></div>}
      </div>
    </RetroDialog>}
  </aside>;
}
