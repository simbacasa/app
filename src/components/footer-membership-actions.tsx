"use client";

import { MembershipDeclarationLink } from "./membership-declaration-link";

export function FooterMembershipActions({ de = false }: { de?: boolean }) {
  return <nav aria-label={de ? "Mitgliedschaft verwalten" : "Membership legal actions"}
    className="grid grid-cols-2 gap-x-3 text-left font-retro text-base leading-tight text-petrol md:flex md:flex-wrap md:justify-center md:gap-x-4 md:font-sans md:text-xs md:text-ink-muted">
    <MembershipDeclarationLink de={de} className="inline-flex min-h-9 items-center md:min-h-7 underline-offset-2 hover:underline focus-visible:underline focus-visible:outline-2 focus-visible:outline-offset-1">
      {de ? "Verträge hier kündigen" : "Cancel membership"}
    </MembershipDeclarationLink>
    <MembershipDeclarationLink withdraw de={de} className="inline-flex min-h-9 items-center md:min-h-7 underline-offset-2 hover:underline focus-visible:underline focus-visible:outline-2 focus-visible:outline-offset-1">
      {de ? "Vertrag widerrufen" : "Withdraw from contract"}
    </MembershipDeclarationLink>
  </nav>;
}
