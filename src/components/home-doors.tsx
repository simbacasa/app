"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { RetroDialog } from "./v6/retro-dialog";
import { QuickChoiceContent, QuickChoices, quickChoiceClass } from "./quick-choice";
import { PublishingQuickStart } from "./publishing-quick-start";

export function HomeDoors({ className, shareAuth, resume, locale, restricted }: {
  className: string;
  shareAuth?: ReactNode;
  resume?: string;
  restricted?: boolean;
  locale: "en" | "de";
}) {
  const de = locale === "de";
  const findLabel = de ? "Ein Zuhause finden" : "Find a home";
  const shareLabel = de ? "Ein Zuhause teilen" : "Share a home";
  const actionClass = "btn btn-primary home-welcome-action !min-h-12 w-full";
  const row = (icon: string, title: string, description: string) =>
    <QuickChoiceContent icon={`/icons/navigation/${icon}.png`} title={title} description={description} />;
  const [dialog, setDialog] = useState<"find" | "share" | null>(resume === "find" && !restricted ? "find" : null);

  return (
    <div className={className}>
      {restricted ? (
        <a href="#noticeglobe-heading" className={actionClass} data-post-accent="offer">{findLabel}</a>
      ) : <button type="button" className={actionClass} data-post-accent="offer"
        aria-haspopup="dialog" onClick={() => setDialog("find")}>{findLabel}</button>}
      <button type="button" className={actionClass} data-post-accent="offer" aria-haspopup="dialog"
        onClick={() => setDialog("share")}>{shareLabel}</button>
      {dialog && (
        <RetroDialog title={dialog === "find" ? findLabel : shareLabel} lockScroll softBackdrop bodyClassName="px-4 py-4 sm:px-5"
          closeLabel={de ? "Schließen" : "Close dialog"} onClose={() => setDialog(null)}>
          {dialog === "share" && shareAuth ? shareAuth : <QuickChoices>
            {dialog === "find" ? <>
              <Link href={de ? "/explore?lang=de" : "/explore"} data-post-accent="offer" className={quickChoiceClass} onNavigate={() => setDialog(null)}>
                {row("explore", de ? "Wohnangebote entdecken" : "Explore homes", de ? "Schau, was gerade frei ist." : "See what's available.")}
              </Link>
              <PublishingQuickStart kind="search" locale={locale} className={quickChoiceClass}>
                {row("post", de ? "Wohnungsgesuch aufgeben" : "Post your home search", de ? "Erzähl anderen, was du suchst." : "Let others know what you're looking for.")}
              </PublishingQuickStart>
            </> : <>
              <PublishingQuickStart kind="offer" locale={locale} className={quickChoiceClass}>
                {row("post", de ? "Wohnangebot veröffentlichen" : "Post your home offer", de ? "Teile dein Zuhause mit der Community." : "Let others know what you're sharing.")}
              </PublishingQuickStart>
              <Link href={de ? "/explore?tab=people&lang=de" : "/explore?tab=people"} data-post-accent="search" className={quickChoiceClass} onNavigate={() => setDialog(null)}>
                {row("profile", de ? "Wohnungssuchende entdecken" : "Explore home seekers", de ? "Schau, wer gerade ein Zuhause sucht." : "See who's looking for a home.")}
              </Link>
            </>}
          </QuickChoices>}
        </RetroDialog>
      )}
    </div>
  );
}
