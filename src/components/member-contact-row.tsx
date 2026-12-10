import type { User } from "@/db/schema";
import { canSeeNames } from "@/lib/access";
import { hasAcceptedOnboarding } from "@/lib/onboarding-progress";
import { isMember } from "@/lib/session";
import { ContactReveal } from "./contact-reveal";
import Link from "next/link";
import type { ReactNode } from "react";
import { Avatar } from "@/components/avatar";
import { contactCopy } from "@/lib/contact-copy";

export function MemberContactRow({ kind, member, locale, extra, children, overview = false }: {
  kind: "offer" | "search";
  member?: { id: string; name: string | null; image: string | null } | null;
  locale: keyof typeof contactCopy;
  overview?: boolean;
  extra?: ReactNode;
  children?: ReactNode;
}) {
  const copy = contactCopy[locale];
  const label = kind === "offer" ? copy.sharedBy : copy.postedBy;
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 border-y border-line py-1.5">
      <div className="flex min-w-0 flex-[1_1_7rem] items-center gap-2">
        {member ? (
          <Link href={`/members/${member.id}`} className="group inline-flex min-h-11 min-w-0 items-center gap-1.5">
            <Avatar name={member.name} image={member.image} size={52} />
            <span className="min-w-0 text-left [overflow-wrap:anywhere]">
              <span className="block text-xs leading-tight text-ink-muted">{label}</span>
              <span className="display block text-xl font-medium leading-tight text-ink underline-offset-2 group-hover:underline">
                {(overview ? member.name?.trim().split(/\s+/)[0] : member.name?.trim()) || copy.anonymous}
              </span>
            </span>
          </Link>
        ) : (
          <p className="min-w-0 text-sm text-ink-muted">{label} {copy.anonymous}</p>
        )}
        {extra}
      </div>
      {children && <div className={`ml-auto min-w-0 max-w-full ${overview ? "" : "max-w-[55%] lg:hidden"}`}>{children}</div>}
    </div>
  );
}

export function PreviewContactRow({ kind, listingId, member, viewer, locale = "en" }: {
  kind: "offer" | "search";
  listingId: number;
  member?: { id: string; name: string | null; image: string | null; contactable: boolean } | null;
  viewer: User | null;
  locale?: keyof typeof contactCopy;
}) {
  if (!member) return null;
  const visible = canSeeNames(viewer) ? member : null;
  const canContactOtherMember = !viewer?.isBanned && viewer?.id !== member.id;
  const showContact = canContactOtherMember && member.contactable;
  const showUnavailable = canContactOtherMember && !member.contactable && Boolean(visible);
  if (!visible && !showContact) return null;

  return (
    <MemberContactRow kind={kind} locale={locale} member={visible} overview>
      {showContact && (
        <ContactReveal listingId={listingId} kind={kind} contactName={visible?.name}
          locale={locale} overview signedIn={Boolean(viewer)} member={viewer ? isMember(viewer) : false}
          onboardingAccepted={viewer ? hasAcceptedOnboarding(viewer) : false}
          idCheckStatus={viewer?.idCheckStatus ?? "none"} />
      )}
      {showUnavailable && <span className="text-sm text-ink-muted">{contactCopy[locale].unavailable}</span>}
    </MemberContactRow>
  );
}
