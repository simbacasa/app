"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { marketplaceOnboardingHref } from "@/lib/marketplace-onboarding-link";
import { WelcomeScene } from "@/components/home-scenes";
import { RetroWindowCloseButton } from "@/components/v6/retro-dialog";
import { WindowTitleBar } from "@/components/v6/window-title-bar";

export type VerificationStep = "apply" | "continue" | "review" | "activate";

const primary = {
  apply: ["Apply to join ›", "Mitgliedschaft beantragen ›"],
  continue: ["Continue my application ›", "Antrag fortsetzen ›"],
  review: ["Check my application ›", "Antragsstatus ansehen ›"],
  activate: ["Complete my profile ›", "Profil vervollständigen ›"],
} as const;

function marketplaceDestination(value: string | null) {
  if (!value || !/^\/(?:explore|search(?:\/people)?|(?:listing|requests)\/\d+|members\/[\w%.-]+)(?:\?[^#]*)?$/.test(value)) return null;
  return value;
}

export function MarketplaceVerificationDialog({ step }: { step: VerificationStep }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const search = useSearchParams();
  const direct = marketplaceDestination(search.get("verifyPost"));
  const [selected, setSelected] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState<string | null>(null);
  const destination = selected ?? (direct === dismissed ? null : direct);
  const de = search.get("lang") === "de" || Boolean(destination && new URL(destination, "http://localhost").searchParams.get("lang") === "de");

  useEffect(() => {
    const intercept = (event: MouseEvent) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!(link instanceof HTMLAnchorElement) || link.origin !== location.origin || link.target || link.hasAttribute("download")) return;
      const path = marketplaceDestination(link.dataset.verificationContact || link.pathname + link.search);
      if (!path) return;
      event.preventDefault();
      setSelected(path);
    };
    document.addEventListener("click", intercept, true);
    return () => document.removeEventListener("click", intercept, true);
  }, []);

  useEffect(() => {
    if (destination && !dialog.current?.open) dialog.current?.showModal();
  }, [destination]);

  function close() {
    setSelected(null);
    setDismissed(direct);
  }

  const dismiss = () => dialog.current?.close();

  return (
    <dialog ref={dialog} onClose={close} aria-labelledby="marketplace-verification-title"
      className="m-auto max-h-[85dvh] w-[min(26rem,calc(100%-2rem))] overflow-auto border border-petrol bg-background p-0 text-ink shadow-[3px_3px_0_var(--color-petrol)] backdrop:bg-black/35">
      <WindowTitleBar label={<span id="marketplace-verification-title">{de ? "Werde Teil der Community" : "Join the community"}</span>}
        action={<RetroWindowCloseButton label={de ? "Dialog schließen" : "Close dialog"} onClose={dismiss} />} />
      <div className="space-y-3 px-5 py-5 sm:px-6">
        {destination && <WelcomeScene />}
        <h2 className="display text-2xl">{de ? "Werde Teil der SimbaCasa-Community." : "Join the SimbaCasa community."}</h2>
        <p className="text-sm leading-relaxed">{de
          ? "SimbaCasa ist eine ausgewählte Community. Sobald dein Antrag angenommen und dein Konto aktiviert ist, kannst du alle Beiträge ansehen und andere Mitglieder kontaktieren."
          : "SimbaCasa is a curated community. Once your application has been approved and your account activated, you can explore all posts and connect with other members."}</p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <a className="btn btn-primary" href={destination ? marketplaceOnboardingHref(destination, de) : undefined}>
            {primary[step][de ? 1 : 0]}
          </a>
          <button type="button" className="v6-link action-text min-h-11" onClick={dismiss}>{de ? "Vielleicht später" : "Maybe later"}</button>
        </div>
      </div>
    </dialog>
  );
}
