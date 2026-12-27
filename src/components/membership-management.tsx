"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { MembershipDeclarationForm, type DeclarationPrefill } from "./membership-declaration-form";
import type { MembershipLocale } from "@/lib/membership-contract";

export const MembershipWindowTitle = createContext<((title?: string) => void) | null>(null);

const MembershipManagementContext = createContext<((action: "cancel" | "withdraw") => void) | null>(null);

export function useMembershipDeclaration() {
  return useContext(MembershipManagementContext);
}

export function MembershipManagement({ children, details, locale, languageAbove }: {
  children: ReactNode; /** The page already shows the language choice. */ languageAbove?: boolean; details: DeclarationPrefill; locale: MembershipLocale;
}) {
  const setTitle = useContext(MembershipWindowTitle);
  const [view, setView] = useState<"cancel" | "withdraw">();
  const panel = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const router = useRouter();

  const position = useRef<{ container: HTMLElement; top: number } | null>(null);

  useEffect(() => {
    if (view) {
      if (position.current) position.current.container.scrollTop = 0;
      panel.current?.querySelector<HTMLElement>("[data-membership-heading]")?.focus({ preventScroll: true });
    } else {
      if (position.current) position.current.container.scrollTop = position.current.top;
      trigger.current?.focus({ preventScroll: true });
    }
  }, [view]);

  function open(action: "cancel" | "withdraw") {
    trigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const container = trigger.current?.closest<HTMLElement>("[data-dialog-body]");
    position.current = container ? { container, top: container.scrollTop } : null;
    setView(action);
    setTitle?.(action === "withdraw" ? (locale === "de" ? "Vertrag widerrufen" : "Withdraw from contract")
      : (locale === "de" ? "Mitgliedschaft kündigen" : "Cancel membership"));
  }

  return <MembershipManagementContext.Provider value={open}>
    <div hidden={Boolean(view)}>{children}</div>
    {view && <div ref={panel}>
      <MembershipDeclarationForm inline languageAbove={languageAbove} locale={locale} withdraw={view === "withdraw"} prefill={details}
        onDismiss={(received) => { setView(undefined); setTitle?.(); if (received) router.refresh(); }} />
    </div>}
  </MembershipManagementContext.Provider>;
}
