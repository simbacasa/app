import type { User } from "@/db/schema";
import { canSeeNames } from "@/lib/access";
import { onboardingReady, hasAcceptedOnboarding } from "@/lib/onboarding-progress";
import { isMember } from "@/lib/session";
import { ContactReveal } from "./contact-reveal";
import Link from "next/link";
import type { ReactNode } from "react";
import { ProfileSticker } from "@/components/profile-sticker";
import type { StickerPreferences } from "@/lib/profile-sticker";
import { contactCopy } from "@/lib/contact-copy";

export function MemberContactRow({ kind, member, locale, extra, children, overview = false, sidebar = false }: {
  kind: "offer" | "search";
  member?: { id: string; name: string | null; image: string | null; profileSticker?: StickerPreferences | null } | null;
  locale: keyof typeof contactCopy;
  overview?: boolean;
  sidebar?: boolean;
  extra?: ReactNode;
  children?: ReactNode;
}) {
  const copy = contactCopy[locale];
  const label = kind === "offer" ? copy.sharedBy : copy.postedBy;
  const displayName = (overview || sidebar ? member?.name?.trim().split(/\s+/)[0] : member?.name?.trim()) || copy.anonymous;
  const identity = (
    <>
      <ProfileSticker mini={kind === "offer"} name={displayName} image={member?.image} preferences={member?.profileSticker}
        className={kind === "search" ? "max-w-20 shrink-0" : undefined} />
      <span className="preview-member-identity min-w-0 text-left [overflow-wrap:anywhere]">
        <span className="block text-xs leading-tight text-ink-muted">{label}</span>
        {kind === "offer" && <span className="display block text-xl font-medium leading-tight text-ink underline-offset-2 group-hover/profile-link:underline group-focus-visible/profile-link:underline">
          {displayName}
        </span>}
      </span>
    </>
  );
  return (
    <div className={`flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 ${sidebar ? "" : "border-y border-line py-1.5"} ${overview ? "preview-member-row" : ""}`}>
      <div className="flex min-w-0 flex-[1_1_7rem] items-center gap-2">
        {member ? (
          <Link href={`/members/${member.id}`} data-artwork-link className="group/profile-link inline-flex min-h-11 min-w-0 items-center gap-1.5">
            {identity}
          </Link>
        ) : overview ? (
          <span className="inline-flex min-h-11 min-w-0 items-center gap-1.5">{identity}</span>
        ) : (
          <p className="min-w-0 text-sm text-ink-muted">{label} {copy.anonymous}</p>
        )}
        {extra}
      </div>
      {children && <div className={`ml-auto min-w-0 max-w-full ${overview ? "preview-member-action flex min-h-11 items-center" : "max-w-[55%] lg:hidden"}`}>{children}</div>}
    </div>
  );
}

export function PreviewContactRow({ kind, listingId, member, viewer, locale = "en", complete = false, actionsOnly = false, compact = false }: {
  kind: "offer" | "search";
  listingId: number;
  member?: { id: string; name: string | null; image: string | null; profileSticker?: StickerPreferences | null; contactable: boolean; idChecked?: boolean } | null;
  viewer: User | null;
  complete?: boolean;
  actionsOnly?: boolean;
  compact?: boolean;
  locale?: keyof typeof contactCopy;
}) {
  if (!member && !complete) return null;
  const visible = canSeeNames(viewer) ? member : null;
  const ownPost = Boolean(member && viewer?.id === member.id);
  const canContactOtherMember = !viewer?.isBanned && !ownPost;
  if (viewer && !onboardingReady(viewer) && canContactOtherMember && member?.contactable) {
    const path = kind === "offer" ? `/listing/${listingId}` : `/requests/${listingId}`;
    return <Link href={locale === "de" ? `${path}?lang=de` : path} prefetch={false}
      className="relative z-10 inline-flex min-h-11 items-center v6-link">{locale === "de" ? "Kontakt aufnehmen" : "Contact"}</Link>;
  }
  const eligible = Boolean(viewer && onboardingReady(viewer));
  const showContact = canContactOtherMember && member?.contactable && (!compact || eligible);
  const showUnavailable = canContactOtherMember && !member?.contactable && Boolean(visible);
  if (!complete && !visible && !showContact) return null;
  if (compact && actionsOnly && !showContact) return null;

  const action = (
    <>
      {showContact && (
        <ContactReveal listingId={listingId} kind={kind} contactName={visible?.name}
          locale={locale} overview signedIn={Boolean(viewer)} member={viewer ? isMember(viewer) : false}
          onboardingAccepted={viewer ? hasAcceptedOnboarding(viewer) : false}
          idCheckStatus={viewer?.idCheckStatus ?? "none"} />
      )}
      {!compact && (showUnavailable || (complete && !showContact)) && (
        <span className="text-sm text-ink-muted">{ownPost ? (locale === "de" ? "Dein Beitrag" : "Your post") : contactCopy[locale].unavailable}</span>
      )}
    </>
  );

  if (compact && !actionsOnly) {
    if (!visible) return null;
    const name = (kind === "offer" ? visible.name?.trim() : visible.name?.trim().split(/\s+/)[0]) || contactCopy[locale].anonymous;
    return <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-2">
      <Link href={`/members/${visible.id}`} aria-label={kind === "offer" ? name : undefined} data-artwork-link className="relative z-10 inline-flex min-h-11 min-w-0 items-center gap-1.5 text-sm text-petrol">
        <ProfileSticker compact={kind === "offer"} name={name} image={visible.image} preferences={visible.profileSticker}
          className={kind === "search" ? "max-w-20 shrink-0" : undefined} />
      </Link>
      {showContact && <div className="relative z-10">{action}</div>}
    </div>;
  }
  return actionsOnly ? action : (
    <MemberContactRow kind={kind} locale={locale} member={visible} overview>{action}</MemberContactRow>
  );
}
