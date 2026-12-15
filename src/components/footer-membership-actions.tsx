"use client";

import { MembershipDeclarationLink } from "./membership-declaration-link";

export function FooterMembershipActions({ de = false }: { de?: boolean }) {
  return <nav aria-label={de ? "Mitgliedschaft verwalten" : "Membership legal actions"}
    className="flex flex-wrap justify-center gap-x-4 font-retro text-base leading-tight text-petrol">
    <MembershipDeclarationLink de={de} className="inline-flex min-h-11 items-center underline-offset-2 hover:underline focus-visible:underline">
      {de ? "Verträge hier kündigen" : "Cancel membership"}
    </MembershipDeclarationLink>
    <MembershipDeclarationLink withdraw de={de} className="inline-flex min-h-11 items-center underline-offset-2 hover:underline focus-visible:underline">
      {de ? "Vertrag widerrufen" : "Withdraw from contract"}
    </MembershipDeclarationLink>
  </nav>;
}
