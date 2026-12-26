"use client";

import { MembershipDeclarationLink } from "./membership-declaration-link";

export function FooterMembershipActions({ de = false }: { de?: boolean }) {
  return <nav aria-label={de ? "Mitgliedschaft verwalten" : "Membership legal actions"}
    className="flex flex-wrap justify-center gap-x-4 font-sans text-xs text-ink-muted">
    <MembershipDeclarationLink de={de} className="inline-flex min-h-7 items-center underline-offset-2 hover:underline focus-visible:underline focus-visible:outline-2 focus-visible:outline-offset-1">
      {de ? "Verträge hier kündigen" : "Cancel membership"}
    </MembershipDeclarationLink>
    <MembershipDeclarationLink withdraw de={de} className="inline-flex min-h-7 items-center underline-offset-2 hover:underline focus-visible:underline focus-visible:outline-2 focus-visible:outline-offset-1">
      {de ? "Vertrag widerrufen" : "Withdraw from contract"}
    </MembershipDeclarationLink>
  </nav>;
}
