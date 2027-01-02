"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { membershipLinkClass } from "@/lib/membership-link-class";
import { openWindow } from "@/lib/window-history";
import { BackChevron, backLinkClass } from "./v6/back-link";
import { MembershipDeclarationForm, type DeclarationPrefill } from "./membership-declaration-form";
import type { MembershipLocale } from "@/lib/membership-contract";

export const MembershipWindowTitle = createContext<((title?: string) => void) | null>(null);

type View = "cancel" | "withdraw" | "contribution" | "payments";

const MembershipManagementContext = createContext<{
  view?: View; open: (view: View) => void; close: () => void; /** Where an open view shows its content. */ slot: HTMLElement | null;
} | null>(null);

export function useMembershipViews() {
  return useContext(MembershipManagementContext);
}

export function useMembershipDeclaration() {
  return useContext(MembershipManagementContext)?.open ?? null;
}

/** A link that shows its content in place of the membership page, with a way back. */
export function MembershipView({ name, label, children }: { name: "contribution" | "payments"; label: string; children: ReactNode }) {
  const views = useMembershipViews();
  return <>
    <button type="button" className={membershipLinkClass} onClick={() => views?.open(name)}>{label}</button>
    {views?.view === name && views.slot && createPortal(<>
      <h2 data-membership-heading tabIndex={-1} className="v6-h2 mb-3 text-petrol outline-none">{label}</h2>
      {children}
    </>, views.slot)}
  </>;
}

export function MembershipManagement({ children, details, locale, languageAbove }: {
  children: ReactNode; /** The page already shows the language choice. */ languageAbove?: boolean; details: DeclarationPrefill; locale: MembershipLocale;
}) {
  const setTitle = useContext(MembershipWindowTitle);
  const [view, setView] = useState<View>();
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const router = useRouter();

  const position = useRef<{ container: HTMLElement; top: number } | null>(null);

  useEffect(() => {
    if (view) {
      if (position.current) position.current.container.scrollTop = 0;
      if (slot) panel.current?.scrollIntoView({ block: "nearest" });
      panel.current?.querySelector<HTMLElement>("[data-membership-heading]")?.focus({ preventScroll: true });
    } else {
      if (position.current) position.current.container.scrollTop = position.current.top;
      trigger.current?.focus({ preventScroll: true });
    }
  }, [view, slot]);

  const reading = view === "contribution" || view === "payments";
  useEffect(() => {
    if (!reading) return;
    const opened = openWindow({ page: false, busy: () => false, close: () => setView(undefined) });
    return () => opened.remove();
  }, [reading]);

  function open(action: View) {
    trigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const container = trigger.current?.closest<HTMLElement>("[data-dialog-body]");
    position.current = container ? { container, top: container.scrollTop } : null;
    setView(action);
    if (action === "cancel" || action === "withdraw") setTitle?.(action === "withdraw" ? (locale === "de" ? "Vertrag widerrufen" : "Withdraw from Contract")
      : (locale === "de" ? "Mitgliedschaft kündigen" : "Cancel Membership"));
  }

  return <MembershipManagementContext.Provider value={{ view, open, close: () => setView(undefined), slot }}>
    <div hidden={Boolean(view)}>{children}</div>
    {reading && <div ref={panel}>
      <button type="button" className={`${backLinkClass} mb-3`} onClick={() => setView(undefined)}><BackChevron />{locale === "de" ? "Zurück" : "Back"}</button>
      <div ref={setSlot} />
    </div>}
    {view && !reading && <div ref={panel}>
      <MembershipDeclarationForm inline languageAbove={languageAbove} locale={locale} withdraw={view === "withdraw"} prefill={details}
        onDismiss={(received) => { setView(undefined); setTitle?.(); if (received) router.refresh(); }} />
    </div>}
  </MembershipManagementContext.Provider>;
}
