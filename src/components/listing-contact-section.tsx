import Link from "next/link";
import type { ReactNode } from "react";
import { Avatar } from "@/components/avatar";
import { VerifiedMark } from "@/components/brand/trust";
import { contactCopy } from "@/lib/contact-copy";

export function ListingContactSection({ kind, member, locale, experienceCount = 0, experiences, contact, supporting, children, className = "" }: {
  kind: "offer" | "search";
  member: { id: string; name: string | null; image: string | null; idChecked: boolean } | null;
  locale: "en" | "de";
  experienceCount?: number;
  experiences?: ReactNode;
  contact?: ReactNode;
  supporting?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  const copy = contactCopy[locale];
  const firstName = member?.name?.trim().split(/\s+/)[0];
  const href = member && `/members/${encodeURIComponent(member.id)}`;

  return (
    <aside aria-label="Listing contact" className={`listing-contact-sidebar min-w-0 self-start space-y-3 ${member ? "pt-4" : ""} ${className}`}>
      {(member || children || contact) && (
        <div className="retro-card space-y-3 border border-petrol/70 bg-paper p-3 sm:p-4">
          {member && href && (
            <div className="grid grid-cols-[6rem_minmax(0,1fr)] items-start gap-3 sm:grid-cols-[7rem_minmax(0,1fr)]">
              <Link href={href} aria-label={`View ${firstName || "member"} profile`} className="-mt-7 ml-1 block -rotate-6">
                <Avatar name={firstName ?? null} image={member.image} size="profile" />
              </Link>
              <div className="min-w-0 [overflow-wrap:anywhere]">
                <p className="text-sm text-ink-muted">{kind === "offer" ? copy.sharedBy : copy.postedBy}</p>
                <h2 className="v6-h2 text-petrol"><Link href={href}>{firstName || copy.anonymous}</Link></h2>
                {member.idChecked && <VerifiedMark label={locale === "de" ? "Verifiziertes Mitglied" : "Verified member"} />}
                <div className="flex flex-wrap gap-x-3">
                  <Link href={href} className="v6-link inline-flex min-h-7 items-center py-1 text-sm">View profile ›</Link>
                  {experienceCount > 0 && (
                    <Link href={`${href}#home-sharing-experiences`} className="v6-link inline-flex min-h-7 items-center py-1 text-sm">
                      {experienceCount} home-sharing {experienceCount === 1 ? "experience" : "experiences"}
                    </Link>
                  )}
                </div>
              </div>
            </div>
          )}
          {children}
          {contact}
        </div>
      )}
      {experiences}
      {supporting}
    </aside>
  );
}

export function ListingContactNotes({ report, className = "" }: { report?: ReactNode; className?: string }) {
  return (
    <div className={`px-1 text-xs text-ink-muted ${className}`}>
      <p>Arrange rental terms and payments directly with each other.</p>
      <div className="flex flex-wrap gap-x-4">
        <Link href="/about#trust" className="v6-link inline-flex min-h-11 items-center text-sm">How trust works here</Link>
        {report}
      </div>
    </div>
  );
}
