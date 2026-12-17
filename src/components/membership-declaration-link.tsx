"use client";

import { useState, type MouseEvent, type ReactNode } from "react";
import { readLegalLanguage } from "./legal-language-selector";
import { useRouter } from "next/navigation";
import { MembershipDeclarationForm, type DeclarationPrefill } from "./membership-declaration-form";
import { useMembershipDeclaration } from "./membership-management";
import type { MembershipLocale } from "@/lib/membership-contract";

export function MembershipDeclarationLink({ withdraw = false, de = false, children, className }: {
  withdraw?: boolean; de?: boolean; children: ReactNode; className?: string;
}) {
  const router = useRouter();
  const openInMembership = useMembershipDeclaration();
  const [dialog, setDialog] = useState<{ locale: MembershipLocale; prefill?: DeclarationPrefill }>();
  const [loading, setLoading] = useState(false);
  const href = `/membership/${withdraw ? "withdraw" : "cancel"}${de ? "?lang=de" : ""}`;

  async function load(locale: MembershipLocale) {
    const response = await fetch(`/api/membership/declarations?lang=${locale}`, { cache: "no-store" });
    if (!response.ok) throw new Error("Unable to load declaration details");
    const { prefill } = await response.json();
    setDialog({ locale, prefill });
  }

  async function open(event: MouseEvent<HTMLAnchorElement>) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (openInMembership) { openInMembership(withdraw ? "withdraw" : "cancel"); return; }
    if (loading) return;
    setLoading(true);
    const locale = de ? "de" : readLegalLanguage();
    try { await load(locale); }
    catch { setDialog({ locale }); }
    finally { setLoading(false); }
  }

  return <>
    <a href={href} className={className} aria-haspopup={openInMembership ? undefined : "dialog"} aria-busy={loading} onClick={open}>{children}</a>
    {dialog && <MembershipDeclarationForm key={dialog.locale} {...dialog} withdraw={withdraw}
      onDismiss={(received) => { setDialog(undefined); if (received) router.refresh(); }}
      onLanguageChange={(locale) => void load(locale).catch(() => setDialog({ ...dialog, locale }))} />}
  </>;
}
