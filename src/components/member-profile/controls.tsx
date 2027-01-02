"use client";


import { changeConnectionVisibility } from "@/app/profile/connection-visibility";
import { objectToInvitationVisibility } from "@/app/profile/invitation-privacy";
import Image from "next/image";
import Link from "next/link";
import { draftsAnchor } from "@/lib/account-draft-types";
import { MyPostsLink } from "@/components/my-posts-back";
import { useRouter } from "next/navigation";
import { FloppyDisk } from "@/components/saved-posts";
import { savedPostsHref } from "@/lib/saved-post-key";
import { useEffect, useOptimistic, useRef, useState, type ReactNode } from "react";
import { InviteTrigger } from "@/components/invite-link";
import { ProfileForm, type EditableProfile } from "@/components/profile-form";
import { MembershipWindowTitle } from "@/components/membership-management";
import { PixelIcon } from "@/components/brand/v2/analog";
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
      className={photograph ? "block w-full cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2" : introduction ? "v6-link action-text inline-flex min-h-11 items-center text-sm" : "btn btn-primary"}
      onClick={() => setOpen(true)}>
      {photograph ? <ProfileSticker name={profile.name ?? "Your name"} preferences={profile.profileSticker} /> : introduction ? (de ? "Vorstellung hinzufügen" : "Add an introduction") : (de ? "Profil bearbeiten" : "Edit profile")}
    </button>
    {open && <ProfileForm profile={profile} onClose={close} de={de} initialTab={introduction ? 1 : 0} />}
  </>;
}

const actionClass = "btn btn-secondary flex !min-h-11 w-full min-w-0 !justify-start gap-1.5 px-2 text-left leading-tight sm:gap-2 sm:px-3";

const settingsRowClass = "flex min-h-16 w-full items-center gap-3 px-4 py-3 sm:gap-4 sm:px-5";

/** Lines text up under a row's name instead of its icon. */
const settingsIndentClass = "pl-15 pr-4 sm:pl-17 sm:pr-5";

function SettingsIcon({ src }: { src: string }) {
  return <Image alt="" src={src} width={32} height={32} unoptimized className="shrink-0 [image-rendering:pixelated]" />;
}

/** One part of the account: icon, name and current state. With children, the whole row opens to show them. */
function SettingsRow({ icon, title, status, done = false, open = false, action, children }: {
  icon: string; title: string; status: string; done?: boolean; open?: boolean; action?: ReactNode; children?: ReactNode;
}) {
  const heading = <>
    <SettingsIcon src={icon} />
    <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-3">
      <div className="min-w-[min(13rem,100%)] flex-1">
        <h3 className="v6-h3">{title}</h3>
        <p className="mt-0.5 flex items-start gap-1 text-sm text-ink-muted">
          {done && <PixelIcon name="check" size={20} className="-ml-0.5 shrink-0 text-petrol" />}
          <span className="min-w-0 break-words">{status}</span>
        </p>
      </div>
      {action}
    </div>
  </>;
  if (!children) return <div className={settingsRowClass}>{heading}</div>;
  return <details className="group" open={open}>
    <summary className={`${settingsRowClass} cursor-pointer list-none hover:bg-petrol-tint [&::-webkit-details-marker]:hidden`}>
      {heading}
      <PixelIcon name="chevron" size={20} className="shrink-0 text-petrol group-open:rotate-180" />
    </summary>
    <div className={`${settingsIndentClass} pb-5`}>{children}</div>
  </details>;
}

/** Each connection still needs the other person's choice too, see lib/invitation-connections. */
function ConnectionSwitch({ visible, de }: { visible: boolean; de: boolean }) {
  const [on, setOn] = useOptimistic(visible);
  async function change() {
    const form = new FormData();
    form.set("visibility", on ? "hide" : "show");
    setOn(!on);
    await changeConnectionVisibility(form);
  }
  return <form action={change}>
    <button type="submit" role="switch" aria-checked={on} aria-labelledby="account-connections" aria-describedby="account-connections-note"
      className={`${settingsRowClass} cursor-pointer text-left hover:bg-petrol-tint`}>
      <SettingsIcon src="/landing/community-together.png" />
      <span className="min-w-0 flex-1">
        <span id="account-connections" className="v6-h3 block text-balance">{de ? "Zeigen, wer mich eingeladen hat und wen ich eingeladen habe" : "Show who invited me and who I invited"}</span>
        <span id="account-connections-note" className="mt-0.5 block text-sm text-ink-muted">{de ? "Eine Person erscheint nur, wenn sie das auch einschaltet." : "Each person only appears if they turn this on too."}</span>
      </span>
      <span aria-hidden="true" className="flex shrink-0 items-center gap-2 font-retro text-lg leading-none text-petrol">
        {on ? (de ? "An" : "On") : (de ? "Aus" : "Off")}<span className="retro-switch-track"><span /></span>
      </span>
    </button>
  </form>;
}

export function ProfileAccountActions({ telegramHandle, telegramLinked, isBanned, canInvite, accountEmail, pendingEmail, suggestedEmail, verificationStatus, de, membershipContent, membershipTitle, membershipHref, connectionVisibility, invitationHidden, supportHref, draftKinds = [], paidMembership = false, saved }: {
  telegramHandle: string | null; telegramLinked: boolean; isBanned: boolean; canInvite: boolean;
  accountEmail: string | null; pendingEmail?: string; suggestedEmail?: string; verificationStatus: User["idCheckStatus"]; de: boolean;
  membershipContent?: ReactNode; membershipTitle?: string; membershipHref?: string; connectionVisibility?: boolean; invitationHidden?: boolean; supportHref?: string;
  /** Deleting the account ends a paid membership without a refund. */
  paidMembership?: boolean;
  /** How many posts are on their list. Left out where there is no list yet. */
  saved?: number;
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
  const deleteTrigger = useRef<HTMLButtonElement>(null);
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
  function keepAccount() {
    setError("");
    setConfirming(false);
    requestAnimationFrame(() => deleteTrigger.current?.focus());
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

  const settingsTitle = de ? "Kontoeinstellungen" : "Account Settings";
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
        {saved !== undefined && <Link href={savedPostsHref} className={actionClass}>
          <FloppyDisk saved={false} className="size-5 shrink-0" /> Saved Posts{saved > 0 && ` · ${saved}`}
        </Link>}
        {membershipHref ? <Link href={membershipHref} className={actionClass}><LionSeal size={20} /> {de ? "Mitgliedschaft" : "Membership"}</Link> :
        <button type="button" ref={membershipTrigger} aria-haspopup="dialog" className={actionClass}
          onClick={() => setMembershipOpen(true)}><LionSeal size={20} /> {de ? "Mitgliedschaft" : "Membership"}</button>}
        {canInvite && <InviteTrigger className={actionClass}>
          <Image alt="" src="/landing/community-together.png" width={20} height={20} unoptimized className="shrink-0 [image-rendering:pixelated]" />
          {de ? "Freunde einladen" : "Invite a Friend"}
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

    {membershipOpen && membershipContent && <RetroDialog title={declarationTitle ?? membershipTitle ?? "Membership"} writing lockScroll seafoam onClose={() => {
      setMembershipOpen(false);
      setDeclarationTitle(undefined);
      requestAnimationFrame(() => membershipTrigger.current?.focus({ preventScroll: true }));
    }}><MembershipWindowTitle.Provider value={setDeclarationTitle}>{membershipContent}</MembershipWindowTitle.Provider></RetroDialog>}

    {open && <RetroDialog title={settingsTitle} writing lockScroll onClose={close} busy={busy} bodyClassName="">
      {confirming ? <section aria-labelledby="account-delete" className="px-4 py-5 sm:px-5">
        <h3 id="account-delete" className="v6-h2">{de ? "Konto endgültig löschen?" : "Delete your account permanently?"}</h3>
        <p className="mt-1 text-sm text-ink-muted">{de ? "Dein Profil, deine Angebote, Gesuche, Fotos und zugehörigen Telegram-Beiträge werden gelöscht. Bewertungen, die du geschrieben hast, bleiben ohne deinen Namen und dein Foto stehen. Bewertungen über dich werden gelöscht. Meldungen über andere Personen bleiben ohne deinen Namen erhalten." : "Your profile, homes, searches, photos and their posts in the Telegram group are removed. Reviews you wrote stay without your name and photo. Reviews about you are deleted. Reports you sent about others are kept without your name."}</p>
        {paidMembership && <div className="mt-3 space-y-2 border border-petrol bg-paper p-3 text-sm">
          <p className="font-medium">{de ? "Deine Mitgliedschaft endet sofort. Nicht genutzte Tage erstatten wir nicht." : "Your membership ends straight away and we don’t refund unused days."}</p>
          <p>{de ? <>Möchtest du die bezahlte Zeit noch nutzen? Dann <Link href="/membership/cancel?lang=de" className="v6-link">kündige</Link> und lösche dein Konto später.</>
            : <>Want to use the time you’ve paid for? <Link href="/membership/cancel?lang=en" className="v6-link">Cancel your membership</Link> and delete your account later.</>}</p>
          <p>{de ? <>In den ersten 14 Tagen deiner Mitgliedschaft kannst du den <Link href="/membership/withdraw?lang=de" className="v6-link">Vertrag widerrufen</Link> und bekommst dein Geld zurück. Mach das am besten, bevor du dein Konto löschst.</>
            : <>In the first 14 days of your membership you can <Link href="/membership/withdraw?lang=en" className="v6-link">withdraw from the contract</Link> and get your money back. It’s best to do that before you delete your account.</>}</p>
        </div>}
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" autoFocus className="btn btn-secondary" disabled={busy} onClick={keepAccount}>{de ? "Konto behalten" : "Keep account"}</button>
          <button type="button" className="btn btn-danger" disabled={busy} onClick={() => accountAction("delete")}>{de ? "Ja, löschen" : "Yes, delete"}</button>
        </div>
      </section> : <div className="divide-y divide-line-strong">
        {!isBanned && <>
          <SettingsRow icon="/icons/navigation/account-email.png" title={de ? "Konto-E-Mail" : "Account email"}
            status={accountEmail ?? (de ? "Keine E-Mail-Adresse hinterlegt." : "No account email set.")} done={Boolean(accountEmail)}>
            <AccountEmailForm address={accountEmail ?? undefined} pending={pendingEmail} initialAddress={suggestedEmail} de={de} />
          </SettingsRow>
          <SettingsRow icon="/landing/trust-identity-card.png" title={de ? "Identitätsprüfung" : "Identity verification"}
            status={verificationLabel} done={verificationStatus === "verified"}
            action={(verificationStatus === "none" || verificationStatus === "rejected") && (
              <Link href={de ? "/verify?lang=de" : "/verify"} className="v6-link action-text inline-flex min-h-11 items-center text-sm">
                {de ? "Identität bestätigen" : "Verify your identity"}
              </Link>
            )} />
          <SettingsRow icon="/icons/navigation/telegram.png" title="Telegram" open={!telegramLinked || !telegramHandle}
            status={telegramLinked ? (de ? "Telegram-Konto verbunden." : "Telegram account connected.") : (de ? "Telegram-Konto nicht verbunden." : "Telegram account not connected.")} done={telegramLinked}>
            <p className="break-words text-sm">{telegramHandle ? `${de ? "Kontaktname" : "Contact username"}: ${telegramHandle}` : (de ? "Zum Veröffentlichen brauchst du einen Telegram-Nutzernamen. Ohne ihn können dir Mitglieder dort keine Direktnachrichten senden." : "You need a Telegram username to publish a post. Without one, members can’t message you on Telegram.")}</p>
            <p className="mt-1 text-sm text-ink-muted">{de ? "Ändere deinen Nutzernamen in den Telegram-Einstellungen und melde dich erneut mit Telegram an, um ihn hier zu übernehmen." : "Add or change your username in Telegram under Settings, then sign in with Telegram to sync it here."}</p>
            <Link href={de ? "/sign-in?next=%2Fprofile%3Flang%3Dde&lang=de" : "/sign-in?next=%2Fprofile"} className="btn btn-secondary mt-3">{telegramLinked ? (de ? "Telegram-Daten aktualisieren" : "Sync Telegram details") : (de ? "Telegram verbinden" : "Connect Telegram")}</Link>
          </SettingsRow>
        </>}
        {(connectionVisibility !== undefined || invitationHidden !== undefined) && <div>
          {connectionVisibility !== undefined && <ConnectionSwitch visible={connectionVisibility} de={de} />}
          {invitationHidden !== undefined && <div className={`${settingsIndentClass} pb-3 text-sm ${connectionVisibility === undefined ? "pt-3" : "-mt-2"}`}>
            {invitationHidden ? <p className="text-ink-muted">{de ? "Dein Beitritt ist im Einladungsverlauf und in Benachrichtigungen ausgeblendet." : "Your join is hidden from invitation history and join notifications."}</p> : (
              <details>
                <summary className="action-text flex min-h-11 w-fit cursor-pointer list-none items-center text-ink-muted underline underline-offset-4 hover:text-ink [&::-webkit-details-marker]:hidden">{de ? "Meinen Beitritt ausblenden" : "Hide my join"}</summary>
                <form action={objectToInvitationVisibility} className="pb-2">
                  <p className="text-ink-muted">{de ? "Du kannst der Mitteilung deines Beitritts an die Person widersprechen, die dich eingeladen hat. Dein Beitritt wird dann im Einladungsverlauf und in Benachrichtigungen ausgeblendet." : "You can object to sharing your join with the member who invited you. This hides it from their invitation history and join notifications."}</p>
                  <button className="btn btn-secondary mt-3">{de ? "Meinen Beitritt ausblenden" : "Hide my join"}</button>
                </form>
              </details>
            )}
          </div>}
        </div>}
        <div className="flex min-h-16 items-stretch justify-between gap-2">
          <button type="button" className={`${settingsRowClass} flex-1 cursor-pointer text-left hover:bg-petrol-tint`} disabled={busy} onClick={() => accountAction("sign-out")}>
            <SettingsIcon src="/icons/navigation/sign-out.png" />
            <span className="v6-h3">{de ? "Abmelden" : "Sign Out"}</span>
          </button>
          {!isBanned && <button type="button" ref={deleteTrigger} className="action-text min-h-11 shrink-0 cursor-pointer px-4 text-sm text-ink-muted underline underline-offset-4 hover:text-ink sm:px-5" disabled={busy}
            onClick={() => { setError(""); setConfirming(true); }}>{de ? "Konto löschen" : "Delete account"}</button>}
        </div>
      </div>}
      {error && <div ref={errorMessage} className="px-4 pb-4 sm:px-5"><RetroError>{error}</RetroError></div>}
    </RetroDialog>}
  </aside>;
}
