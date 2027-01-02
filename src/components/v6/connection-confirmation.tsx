"use client";

import Link from "next/link";
import { homeSharingGuideHref, homeSharingGuideName } from "@/lib/home-sharing-guide";
import { RetroDialog } from "./retro-dialog";
import { CompletionBanner, CompletionBody } from "./completion-banner";

export function ConnectionConfirmation({ host, partial, language, note, onClose }: {
  note?: string;
  host: boolean;
  language: "en" | "de";
  partial: boolean;
  onClose: () => void;
}) {
  const headline = host ? "A home shared." : "A home found.";
  return <RetroDialog title={headline} onClose={onClose} lockScroll bodyClassName="p-0">
    <CompletionBanner scene="connection" play />
    <CompletionBody headline={headline} actions={<>
      <button type="button" className="btn btn-primary" onClick={onClose}>Back to your post</button>
      <Link href="/my-posts" className="v6-link action-text inline-flex min-h-11 items-center">My Posts</Link>
    </>}>
      <p>One more connection that makes the world feel a little more like home.</p>
      {note && <p>{note}</p>}
      <p><Link className="v6-link action-text inline-flex min-h-11 items-center text-sm"
        href={`${homeSharingGuideHref(language)}#safe-home-checklist`}>
        {homeSharingGuideName[language]}
      </Link></p>
      {partial && <p>{host ? "Only the dates you selected were marked as taken." : "Your search is still open for the remaining dates."}</p>}
    </CompletionBody>
  </RetroDialog>;
}
