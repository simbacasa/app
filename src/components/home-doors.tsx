"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { RetroDialog } from "./v6/retro-dialog";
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
  const choiceClass = "btn btn-secondary !flex !min-h-11 w-full !justify-start !px-4 !text-left";
  const [dialog, setDialog] = useState<"find" | "share" | null>(resume === "find" && !restricted ? "find" : null);

  return (
    <div className={className}>
      {restricted ? (
        <Link prefetch={false} href={de ? "/explore?lang=de" : "/explore"} className={actionClass}
          aria-haspopup="dialog">{findLabel}</Link>
      ) : <button type="button" className={actionClass}
        aria-haspopup="dialog" onClick={() => setDialog("find")}>{findLabel}</button>}
      {shareAuth ? (
        <button type="button" className={actionClass} aria-haspopup="dialog"
          onClick={() => setDialog("share")}>{shareLabel}</button>
      ) : (
        <PublishingQuickStart kind="offer" locale={locale} className={actionClass}>{shareLabel}</PublishingQuickStart>
      )}
      {dialog === "find" && (
        <RetroDialog title={findLabel} lockScroll onClose={() => setDialog(null)}>
          <div className="grid gap-2">
            <Link href={de ? "/explore?lang=de" : "/explore"} className={choiceClass} onNavigate={() => setDialog(null)}>
              {de ? "Verfügbare Angebote entdecken" : "Explore available homes"}
            </Link>
            <PublishingQuickStart kind="search" locale={locale} className={choiceClass}>
              {de ? "Dein Wohnungsgesuch aufgeben" : "Post your own home search"}
            </PublishingQuickStart>
          </div>
        </RetroDialog>
      )}
      {dialog === "share" && shareAuth && (
        <RetroDialog title={de ? "Willkommen bei SimbaCasa" : "Welcome to SimbaCasa"} lockScroll onClose={() => setDialog(null)}>
          {shareAuth}
        </RetroDialog>
      )}
    </div>
  );
}
