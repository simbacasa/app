import Link from "next/link";
import type { ReactNode } from "react";
import { PledgeMark, VerifiedMark } from "@/components/brand/trust";
import { MemberContactRow } from "@/components/member-contact-row";

export function ListingContactSection({ kind, member, locale, pledged, contact, report, children }: {
  kind: "offer" | "search";
  member: { id: string; name: string | null; image: string | null; idChecked: boolean } | null;
  locale: "en" | "de";
  pledged?: boolean;
  contact?: ReactNode;
  report?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <aside aria-label="Listing contact" className="listing-contact-sidebar min-w-0 self-start border-t border-line pt-4 lg:border lg:bg-paper lg:p-4">
      {member && (
        <div className="mb-3 hidden lg:block">
          <MemberContactRow kind={kind} member={member} locale={locale} sidebar />
          {(member.idChecked || pledged) && (
            <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
              {member.idChecked && <VerifiedMark label={locale === "de" ? "Verifiziertes Mitglied" : "Verified member"} />}
              {pledged && <PledgeMark />}
            </div>
          )}
        </div>
      )}
      {children}
      {contact && (
        <div className="space-y-2.5">
          <p className="font-semibold">Interested? Say hello.</p>
          {contact}
          <p className="text-xs leading-relaxed text-ink-muted">
            Agree on the rental terms and arrange rent payments directly with each other.
          </p>
        </div>
      )}
      {(contact || pledged) && (
        <p className="mt-2 text-xs leading-relaxed text-ink-muted">
          {contact && <span>Identity checks help establish who someone is. Use your own judgement when making arrangements.{" "}</span>}
          <Link href="/about#trust" className="v6-link inline-flex min-h-9 items-center">How trust works here</Link>
          {pledged && <span className="block">The Fair Rent Pledge is the host&apos;s own promise, not a price check by us.</span>}
        </p>
      )}
      {report}
    </aside>
  );
}
